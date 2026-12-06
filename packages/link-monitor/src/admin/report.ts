import { blocks, elements, type Block, type BlockInteraction } from "@emdash-cms/blocks/server";
import { pluginRoute, type PluginContext } from "emdash/plugin";

import { getIndexedLink, indexedLinks, REPORT_GROUPS } from "../link-index.js";

const PAGE_SIZE = 10;

async function reportPage(ctx: PluginContext, after?: string, before?: string) {
  const boundary = after ? { gt: after } : before ? { lt: before } : undefined;
  const { items, hasMore } = await indexedLinks(ctx).query({
    where: {
      group: { lt: REPORT_GROUPS.length },
      ...(boundary ? { sortKey: boundary } : {}),
    },
    orderBy: { sortKey: before ? "desc" : "asc" },
    limit: PAGE_SIZE,
  });
  const rows = items.map(({ data }) => data);
  if (before) rows.reverse();
  return {
    rows,
    previous: before ? hasMore : Boolean(after),
    next: before ? true : hasMore,
  };
}

function pageOffset(requested: number, count: number): number {
  return Math.min(
    Math.floor(requested / PAGE_SIZE) * PAGE_SIZE,
    Math.floor(Math.max(count - 1, 0) / PAGE_SIZE) * PAGE_SIZE,
  );
}

export function createReportRoute() {
  return pluginRoute({
    methods: ["POST"],
    request: { body: "json" },
    handler: async ({ input }, ctx) => {
      const interaction = input as BlockInteraction;
      const value =
        interaction?.type === "block_action" && typeof interaction.value === "object"
          ? (interaction.value as {
              url?: unknown;
              offset?: unknown;
              before?: unknown;
              after?: unknown;
            } | null)
          : null;
      const requested = Number.isSafeInteger(value?.offset)
        ? Math.max(0, Number(value?.offset))
        : 0;
      const response: Block[] = [blocks.header("Link Monitor")];

      const selected =
        interaction?.type === "block_action" &&
        interaction.action_id === "entries" &&
        typeof value?.url === "string"
          ? await getIndexedLink(ctx, value.url)
          : undefined;
      if (selected) {
        const entryOffset = pageOffset(requested, selected.entries.length);
        response.push(blocks.context(selected.url.slice(0, 1800)));
        const entries = await Promise.all(
          selected.entries.slice(entryOffset, entryOffset + PAGE_SIZE).map(async (entry) => ({
            entry,
            content: await ctx.content?.get(entry.collection, entry.id),
          })),
        );
        for (const { entry, content } of entries) {
          if (content?.status !== "published") continue;
          const title = content.data?.title;
          const label =
            typeof title === "string" && title.trim() ? title : content.slug || entry.id;
          response.push(
            blocks.actions([elements.link(label.slice(0, 120), { kind: "content", ...entry })]),
          );
        }
        response.push(
          blocks.actions([
            elements.button("report", "All links"),
            ...(entryOffset > 0
              ? [
                  elements.button("entries", "Previous", {
                    value: { offset: entryOffset - PAGE_SIZE, url: selected.url },
                  }),
                ]
              : []),
            ...(entryOffset + PAGE_SIZE < selected.entries.length
              ? [
                  elements.button("entries", "Next", {
                    value: { offset: entryOffset + PAGE_SIZE, url: selected.url },
                  }),
                ]
              : []),
          ]),
        );
        return { blocks: response };
      }

      const before = typeof value?.before === "string" ? value.before : undefined;
      const after = !before && typeof value?.after === "string" ? value.after : undefined;
      const { rows, previous, next } = await reportPage(ctx, after, before);
      const first = rows[0];
      const last = rows.at(-1);
      if (!first || !last) {
        response.push(blocks.context("No link issues on this page."));
        if (before || after)
          response.push(blocks.actions([elements.button("report", "All links")]));
        return { blocks: response };
      }
      let previousGroup: number | undefined;
      for (const { url, entries, group, result } of rows) {
        const label = REPORT_GROUPS[group];
        if (label && group !== previousGroup) response.push(blocks.header(label));
        previousGroup = group;
        const status = result?.statusCode ? `HTTP ${result.statusCode} · ` : "";
        const entryLabel = entries.length === 1 ? "entry" : "entries";
        response.push(
          blocks.section(
            `${url.slice(0, 1800)} · ${status}${entries.length} published ${entryLabel}`,
            {
              accessory: elements.button("entries", "View entries", { value: { url } }),
            },
          ),
        );
      }
      const controls = [];
      if (previous)
        controls.push(elements.button("report", "Previous", { value: { before: first.sortKey } }));
      if (next)
        controls.push(elements.button("report", "Next", { value: { after: last.sortKey } }));
      if (controls.length) response.push(blocks.actions(controls));
      return { blocks: response };
    },
  });
}
