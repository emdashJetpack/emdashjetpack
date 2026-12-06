import type { SandboxedPlugin } from "emdash/plugin";
import { pluginRoute } from "emdash/plugin";

import { adminRoute } from "./admin/dashboard.js";
import { loadAiConfig } from "./modules/config.js";
import { createTranslatedDraft, readTranslatableFields } from "./modules/translate.js";

const plugin: SandboxedPlugin = {
  routes: {
    admin: adminRoute,
    "editor-translate": pluginRoute({
      methods: ["POST"],
      request: { body: "json" },
      handler: async (routeCtx, ctx) => {
        const config = await loadAiConfig(ctx);
        if (!config.enabled) {
          return { ok: false, error: "ai_disabled" };
        }
        const entry = routeCtx.ui?.entry;
        if (!entry) {
          return { ok: false, error: "entry_required" };
        }
        if (!config.translationCollections.includes(entry.collection)) {
          return { ok: false, error: "collection_not_allowed" };
        }

        const input = routeCtx.input as { targetLocale?: string } | undefined;
        const targetLocale =
          typeof input?.targetLocale === "string" && input.targetLocale.trim()
            ? input.targetLocale.trim()
            : config.defaultLocale;

        const source = await ctx.content?.get(entry.collection, entry.id);
        const fields = readTranslatableFields(source);
        if (!fields) {
          return { ok: false, error: "missing_title" };
        }

        return createTranslatedDraft(ctx, config, {
          collection: entry.collection,
          entryId: entry.id,
          targetLocale,
          ...fields,
        });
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
