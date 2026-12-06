import { AnalyticsBeaconSchema, STORAGE_KEYS, sha256Hex } from "../../../shared/src/index.ts";
import { pluginRoute } from "emdash/plugin";
import type { PluginContext } from "emdash/plugin";

import { loadCoreConfig } from "./config.js";

function utcDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

async function incrementPathViews(ctx: PluginContext, path: string): Promise<number> {
  const date = utcDateKey();
  const pathHash = await sha256Hex(path);
  const key = STORAGE_KEYS.analyticsDailyRollup(date, pathHash);
  for (let attempt = 0; attempt < 12; attempt++) {
    const current = await ctx.kv.getVersioned<{ views: number }>(key);
    const views = (current?.value.views ?? 0) + 1;
    const written = await ctx.kv.compareAndSet(key, current?.revision ?? null, {
      path,
      views,
      date,
    });
    if (written.applied) return views;
  }
  throw new Error("Analytics counter busy. Please retry.");
}

export const beaconRoute = pluginRoute({
  public: true,
  methods: ["POST"],
  request: { body: "json", maxBytes: 8192 },
  handler: async (routeCtx, ctx) => {
    const config = await loadCoreConfig(ctx);
    if (!config.modules.analytics) {
      return { accepted: false, reason: "module_disabled" };
    }

    const parsed = AnalyticsBeaconSchema.safeParse(routeCtx.input);
    if (!parsed.success) {
      return { accepted: false, reason: "invalid_payload" };
    }

    const { path } = parsed.data;
    if (config.analytics.excludePaths.some((prefix) => path.startsWith(prefix))) {
      return { accepted: false, reason: "excluded_path" };
    }

    const views = await incrementPathViews(ctx, path);
    ctx.log.debug("analytics beacon", { path, views });
    return { accepted: true };
  },
});
