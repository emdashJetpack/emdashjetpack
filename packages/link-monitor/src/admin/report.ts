import { blocks, elements, type Block, type BlockInteraction } from "@emdash-cms/blocks/server";
import { pluginRoute, type PluginContext } from "emdash/plugin";

import type { LinkCheckResult } from "../check-links.js";
import { urlHostAllowed } from "../host-allowlist.js";
import { ENTRY_LINKS_PREFIX, LINK_STATUS_PREFIX } from "../keys.js";
import type { LinkMonitorNetworkPolicy } from "../network-policy.js";

type Entry = { collection: string; id: string };
type Group = "Broken" | "Unchecked" | "Outside the host allowlist";
type ReportRow = { url: string; entries: Entry[]; group: Group; statusCode: number | undefined };

const GROUPS: Group[] = ["Broken", "Unchecked", "Outside the host allowlist"];
const PAGE_SIZE = 10;

async function loadReport(ctx: PluginContext, networkPolicy: LinkMonitorNetworkPolicy) {
  // The host adds the plugin slug to the prefix. A short prefix also fits D1's LIKE limit.
  const linkData = await ctx.kv.list("lnk:");
  const catalog = linkData.filter(({ key }) => key.startsWith(ENTRY_LINKS_PREFIX));
  const statusByUrl = new Map(
    linkData
      .filter(({ key }) => key.startsWith(LINK_STATUS_PREFIX))
      .map(({ key, value }) => [key.slice(LINK_STATUS_PREFIX.length), value as LinkCheckResult]),
  );
  const rows = new Map<string, ReportRow>();
  for (const { key, value } of catalog) {
    const [collection, id] = key.slice(ENTRY_LINKS_PREFIX.length).split(":");
    if (!collection || !id) continue;
    const { urls } = value as { urls: string[] };
    for (const url of new Set(urls)) {
      const row = rows.get(url);
      if (row) {
        row.entries.push({ collection, id });
        continue;
      }

      const result = statusByUrl.get(url);
      const outsideAllowlist =
        networkPolicy.mode === "allowlist" && !urlHostAllowed(url, networkPolicy.allowedHosts);
      if (!outsideAllowlist && result?.ok) continue;
      const statusCode = outsideAllowlist ? undefined : result?.statusCode;
      const group = outsideAllowlist
        ? "Outside the host allowlist"
        : statusCode
          ? "Broken"
          : "Unchecked";
      rows.set(url, { url, entries: [{ collection, id }], group, statusCode });
    }
  }
  return [...rows.values()].sort(
    (a, b) =>
      GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group) ||
      b.entries.length - a.entries.length ||
      a.url.localeCompare(b.url),
  );
}

function pagination(offset: number, length: number, action: string, url?: string) {
  const controls = [];
  if (offset > 0) {
    controls.push(
      elements.button(action, "Previous", { value: { offset: offset - PAGE_SIZE, url } }),
    );
  }
  if (offset + PAGE_SIZE < length) {
    controls.push(elements.button(action, "Next", { value: { offset: offset + PAGE_SIZE, url } }));
  }
  return controls;
}

function pageOffset(requested: number, count: number): number {
  return Math.min(
    Math.floor(requested / PAGE_SIZE) * PAGE_SIZE,
    Math.floor(Math.max(count - 1, 0) / PAGE_SIZE) * PAGE_SIZE,
  );
}

export function createReportRoute(networkPolicy: LinkMonitorNetworkPolicy) {
  return pluginRoute({
    methods: ["POST"],
    request: { body: "json" },
    handler: async ({ input }, ctx) => {
      const interaction = input as BlockInteraction;
      const value =
        interaction?.type === "block_action" && typeof interaction.value === "object"
          ? (interaction.value as { url?: unknown; offset?: unknown } | null)
          : null;
      const requested = Number.isSafeInteger(value?.offset)
        ? Math.max(0, Number(value?.offset))
        : 0;
      const report = await loadReport(ctx, networkPolicy);
      const response: Block[] = [blocks.header("Link Monitor")];

      const selected =
        interaction?.type === "block_action" && interaction.action_id === "entries"
          ? report.find(({ url }) => url === value?.url)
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
            ...pagination(entryOffset, selected.entries.length, "entries", selected.url),
          ]),
        );
        return { blocks: response };
      }

      if (report.length === 0) {
        response.push(blocks.context("No link issues in the published content catalog."));
      }
      const offset = pageOffset(requested, report.length);
      let previousGroup: Group | undefined;
      for (const { url, entries, group, statusCode } of report.slice(offset, offset + PAGE_SIZE)) {
        if (group !== previousGroup) response.push(blocks.header(group));
        previousGroup = group;
        const status = statusCode ? `HTTP ${statusCode} · ` : "";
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
      const controls = pagination(offset, report.length, "report");
      if (controls.length) response.push(blocks.actions(controls));
      return { blocks: response };
    },
  });
}
