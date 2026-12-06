import { blocks, elements, type BlockInteraction } from "@emdash-cms/blocks/server";
import type { CoreConfig, CoreModuleId } from "../../../shared/src/index.ts";
import { CoreConfigSchema } from "../../../shared/src/index.ts";
import { pluginRoute } from "emdash/plugin";

import { loadCoreConfig, saveCoreConfig } from "../modules/config.js";

const MODULE_IDS = [
  "analytics",
  "related-posts",
  "link-monitor",
  "editorial-polish",
] as const satisfies readonly CoreModuleId[];

const MODULE_LABELS: Record<CoreModuleId, string> = {
  analytics: "Privacy-first analytics",
  "related-posts": "Related posts",
  "link-monitor": "Broken link monitor (separate link-monitor plugin)",
  "editorial-polish": "Editorial polish",
};

function moduleFormResponse(config: CoreConfig) {
  return {
    blocks: [
      blocks.header("EmDash Jetpack"),
      blocks.context(
        "Enable or disable Jetpack modules on this site. Network-heavy features ship as separate plugins with their own permissions.",
      ),
      blocks.form({
        blockId: "jetpack-modules",
        fields: MODULE_IDS.map((id) =>
          elements.toggle(`module:${id}`, MODULE_LABELS[id], {
            initialValue: config.modules[id] ?? false,
          }),
        ),
        submit: { label: "Save modules", actionId: "save-modules" },
      }),
    ],
  };
}

export const adminRoute = pluginRoute({
  methods: ["POST"],
  request: { body: "json" },
  handler: async (routeCtx, ctx) => {
    const input = routeCtx.input as BlockInteraction;

    if (input.type === "form_submit" && input.action_id === "save-modules") {
      const current = await loadCoreConfig(ctx);
      const modules = { ...current.modules };
      for (const id of MODULE_IDS) {
        const key = `module:${id}`;
        if (key in input.values) {
          modules[id] = Boolean(input.values[key]);
        }
      }
      const next = CoreConfigSchema.parse({ ...current, modules });
      await saveCoreConfig(ctx, next);
      return {
        ...moduleFormResponse(next),
        toast: { message: "Jetpack settings saved", type: "success" as const },
      };
    }

    const config = await loadCoreConfig(ctx);
    return moduleFormResponse(config);
  },
});
