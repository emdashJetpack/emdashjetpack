import type { SandboxedPlugin } from "emdash/plugin";

import { adminRoute } from "./admin/dashboard.js";
import { beaconRoute } from "./modules/analytics.js";
import { indexPublishedEntry, relatedRoute } from "./modules/related-posts.js";

const plugin: SandboxedPlugin = {
	hooks: {
		"content:afterPublish": async (event, ctx) => {
			await indexPublishedEntry(ctx, event);
		},
	},
	routes: {
		admin: adminRoute,
		beacon: beaconRoute,
		related: relatedRoute,
		health: {
			handler: async (_routeCtx, ctx) => ({
				ok: true,
				pluginId: ctx.plugin.id,
			}),
		},
	},
};

export default plugin;