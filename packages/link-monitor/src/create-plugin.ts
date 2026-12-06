import type { ContentStateChangeEvent, SandboxedPlugin } from "emdash/plugin";
import { pluginRoute } from "emdash/plugin";

import {
	drainPendingLinkChecks,
	enqueueUrls,
	setLinkCheckNetworkPolicy,
	type LinkCheckResult,
} from "./check-links.js";
import { extractUrlsFromUnknown } from "./extract-urls.js";
import { entryLinksKey, linkStatusKey } from "./keys.js";
import type { LinkMonitorNetworkPolicy } from "./network-policy.js";

const CRON_TASK_NAME = "check-links";

export function createLinkMonitorPlugin(networkPolicy: LinkMonitorNetworkPolicy): SandboxedPlugin {
	setLinkCheckNetworkPolicy(networkPolicy);

	return {
		hooks: {
			"plugin:activate": async (_event, ctx) => {
				if (!ctx.cron) return;
				await ctx.cron.schedule(CRON_TASK_NAME, { schedule: "0 * * * *" });
			},
			"plugin:deactivate": async (_event, ctx) => {
				await ctx.cron?.cancel(CRON_TASK_NAME);
			},
			"content:afterPublish": async (event: ContentStateChangeEvent, ctx) => {
				const id = typeof event.content.id === "string" ? event.content.id : "";
				if (!id) return;

				const fieldData =
					typeof event.content.data === "object" &&
					event.content.data !== null &&
					!Array.isArray(event.content.data)
						? event.content.data
						: event.content;

				const urls = extractUrlsFromUnknown(fieldData);
				await ctx.kv.set(entryLinksKey(event.collection, id), {
					urls,
					scannedAt: new Date().toISOString(),
				});
				await enqueueUrls(ctx, urls);
				ctx.log.debug("link catalog updated", {
					collection: event.collection,
					id,
					count: urls.length,
				});
			},
			cron: async (event, ctx) => {
				if (event.name !== CRON_TASK_NAME) return;
				const processed = await drainPendingLinkChecks(ctx);
				if (processed > 0) {
					ctx.log.debug("link checks completed", { processed });
				}
			},
		},
		routes: {
			catalog: pluginRoute({
				public: true,
				methods: ["GET"],
				request: { body: "none" },
				handler: async (routeCtx, ctx) => {
					const query = routeCtx.input as { collection?: string; id?: string };
					const collection = typeof query.collection === "string" ? query.collection : "";
					const id = typeof query.id === "string" ? query.id : "";
					if (!collection || !id) {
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
					if (!collection || !id) {
						return { links: [] as LinkCheckResult[] };
					}
					const row = await ctx.kv.get<{ urls: string[] }>(entryLinksKey(collection, id));
					const urls = row?.urls ?? [];
					const links: LinkCheckResult[] = [];
					for (const url of urls) {
						const cached = await ctx.kv.get<LinkCheckResult>(linkStatusKey(url));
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