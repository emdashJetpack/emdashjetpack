import type { ContentStateChangeEvent, PluginContext, SandboxedPlugin } from "emdash/plugin";
import { pluginRoute } from "emdash/plugin";

import { backfillPublishedEntries } from "../../shared/src/backfill.ts";

import { createReportRoute } from "./admin/report.js";
import { setLinkCheckNetworkPolicy, type LinkCheckResult } from "./check-links.js";
import { extractUrlsFromUnknown } from "./extract-urls.js";
import { entryLinksKey, linkStatusKey } from "./keys.js";
import { drainDueChecks, getIndexedLink, updateLinkReference } from "./link-index.js";
import type { LinkMonitorNetworkPolicy } from "./network-policy.js";

const CRON_TASK_NAME = "check-links";
const BACKFILL_TASK = "backfill-links";
const BACKFILL_DONE = "state:link-index-complete";

async function indexPublishedEntry(
  ctx: PluginContext,
  event: ContentStateChangeEvent,
  policy: LinkMonitorNetworkPolicy,
): Promise<void> {
  const id = typeof event.content.id === "string" ? event.content.id : "";
  if (!id) return;

  const fieldData =
    typeof event.content.data === "object" &&
    event.content.data !== null &&
    !Array.isArray(event.content.data)
      ? event.content.data
      : event.content;

  const urls = extractUrlsFromUnknown(fieldData);
  await syncEntryLinks(ctx, policy, event.collection, id, urls);
}

async function syncEntryLinks(
  ctx: PluginContext,
  policy: LinkMonitorNetworkPolicy,
  collection: string,
  id: string,
  urls: string[],
): Promise<void> {
  const key = entryLinksKey(collection, id);
  const previous = await ctx.kv.get<{ urls: string[] }>(key);
  const current = new Set(urls);
  for (const url of new Set([...(previous?.urls ?? []), ...urls])) {
    await updateLinkReference(ctx, policy, url, { collection, id }, current.has(url));
  }
  if (urls.length) await ctx.kv.set(key, { urls, scannedAt: new Date().toISOString() });
  else await ctx.kv.delete(key);
}

export function createLinkMonitorPlugin(networkPolicy: LinkMonitorNetworkPolicy): SandboxedPlugin {
  setLinkCheckNetworkPolicy(networkPolicy);
  const policyVersion = JSON.stringify(
    networkPolicy.mode === "allowlist" ? [...networkPolicy.allowedHosts].sort() : null,
  );
  const backfillKey = `state:link-index-backfill:${policyVersion}`;

  return {
    hooks: {
      "plugin:activate": async (_event, ctx) => {
        if (!ctx.cron) return;
        await ctx.cron.schedule(CRON_TASK_NAME, { schedule: "0 * * * *" });
        await ctx.cron.schedule(BACKFILL_TASK, { schedule: "*/5 * * * *" });
      },
      "plugin:deactivate": async (_event, ctx) => {
        await ctx.cron?.cancel(CRON_TASK_NAME);
        await ctx.cron?.cancel(BACKFILL_TASK);
      },
      "content:afterPublish": (event, ctx) => indexPublishedEntry(ctx, event, networkPolicy),
      "content:afterUnpublish": async ({ collection, content }, ctx) => {
        if (typeof content.id === "string")
          await syncEntryLinks(ctx, networkPolicy, collection, content.id, []);
      },
      "content:afterDelete": async ({ collection, id }, ctx) => {
        await syncEntryLinks(ctx, networkPolicy, collection, id, []);
      },
      cron: async (event, ctx) => {
        if (event.name !== BACKFILL_TASK && event.name !== CRON_TASK_NAME) return;
        if (event.name === BACKFILL_TASK || (await ctx.kv.get(BACKFILL_DONE)) !== policyVersion) {
          const collections = ((await ctx.schema?.listCollections()) ?? [])
            .map(({ slug }) => slug)
            .sort();
          const complete = await backfillPublishedEntries(
            ctx,
            backfillKey,
            collections,
            (backfillCtx, entry) => indexPublishedEntry(backfillCtx, entry, networkPolicy),
          );
          if (complete) {
            await ctx.cron?.cancel(BACKFILL_TASK);
            await ctx.kv.set(BACKFILL_DONE, policyVersion);
          } else if (event.name !== BACKFILL_TASK) {
            await ctx.cron?.schedule(BACKFILL_TASK, { schedule: "*/5 * * * *" });
          }
          if (event.name === BACKFILL_TASK) return;
        }
        const clock = Date.parse(event.scheduledAt);
        const processed = await drainDueChecks(ctx, Number.isFinite(clock) ? clock : Date.now());
        if (processed > 0) {
          ctx.log.debug("link checks completed", { processed });
        }
      },
    },
    routes: {
      admin: createReportRoute(),
      catalog: pluginRoute({
        public: true,
        methods: ["GET"],
        request: { body: "none" },
        handler: async (routeCtx, ctx) => {
          const query = routeCtx.input as { collection?: string; id?: string };
          const collection = typeof query.collection === "string" ? query.collection : "";
          const id = typeof query.id === "string" ? query.id : "";
          if (
            !collection ||
            !id ||
            (await ctx.content?.get(collection, id))?.status !== "published"
          ) {
            return { urls: [] as string[] };
          }
          const row = await ctx.kv.get<{ urls: string[] }>(entryLinksKey(collection, id));
          return { urls: row?.urls ?? [] };
        },
      }),
      report: pluginRoute({
        public: true,
        methods: ["GET"],
        request: { body: "none" },
        handler: async (routeCtx, ctx) => {
          const query = routeCtx.input as { collection?: string; id?: string };
          const collection = typeof query.collection === "string" ? query.collection : "";
          const id = typeof query.id === "string" ? query.id : "";
          if (
            !collection ||
            !id ||
            (await ctx.content?.get(collection, id))?.status !== "published"
          ) {
            return { links: [] as LinkCheckResult[] };
          }
          const row = await ctx.kv.get<{ urls: string[] }>(entryLinksKey(collection, id));
          const urls = row?.urls ?? [];
          const links: LinkCheckResult[] = [];
          for (const url of urls) {
            const indexed = await getIndexedLink(ctx, url);
            const cached =
              indexed?.result ?? (await ctx.kv.get<LinkCheckResult>(linkStatusKey(url)));
            links.push(
              cached ?? {
                url,
                ok: false,
                statusCode: 0,
                checkedAt: "",
                error: "not_checked",
              },
            );
          }
          return { links };
        },
      }),
      health: {
        handler: async (_routeCtx, ctx) => ({
          ok: true,
          pluginId: ctx.plugin.id,
          network: Boolean(ctx.http),
          networkPolicy: networkPolicy.mode,
        }),
      },
    },
  };
}
