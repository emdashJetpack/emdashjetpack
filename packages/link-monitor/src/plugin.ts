import type { ContentStateChangeEvent, SandboxedPlugin } from "emdash/plugin";
import { pluginRoute } from "emdash/plugin";

import { extractUrlsFromUnknown } from "./extract-urls.js";

function entryLinksKey(collection: string, id: string): string {
	return `lnk:entry:${collection}:${id}`;
}

const plugin: SandboxedPlugin = {
	hooks: {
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
			ctx.log.debug("link catalog updated", {
				collection: event.collection,
				id,
				count: urls.length,
			});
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
		health: {
			handler: async (_routeCtx, ctx) => ({
				ok: true,
				pluginId: ctx.plugin.id,
			}),
		},
	},
};

export default plugin;