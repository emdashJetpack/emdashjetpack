import { blocks, elements, type BlockInteraction } from "@emdash-cms/blocks/server";
import { SocialConfigSchema, type SocialConfig } from "../../../shared/src/index.ts";
import { pluginRoute } from "emdash/plugin";

import { loadSocialConfig, saveSocialConfig } from "../modules/config.js";

function dashboardResponse(config: SocialConfig) {
  const enabledNetworks = (
    Object.entries(config.networks) as Array<[keyof SocialConfig["networks"], boolean]>
  )
    .filter(([, on]) => on)
    .map(([id]) => id);

  return {
    blocks: [
      blocks.header("Social syndication"),
      blocks.context(
        config.enabled
          ? `On publish, queues posts for: ${enabledNetworks.join(", ") || "(none selected)"}. Delivery to each network API is not implemented yet.`
          : "Syndication is off until enabled below.",
      ),
      blocks.form({
        blockId: "social-settings",
        fields: [
          elements.toggle("enabled", "Queue syndication on publish", {
            initialValue: config.enabled ?? false,
          }),
          elements.toggle("networks:bluesky", "Bluesky", {
            initialValue: config.networks.bluesky ?? false,
          }),
          elements.toggle("networks:mastodon", "Mastodon", {
            initialValue: config.networks.mastodon ?? false,
          }),
          elements.toggle("networks:linkedin", "LinkedIn", {
            initialValue: config.networks.linkedin ?? false,
          }),
          elements.toggle("networks:x", "X", { initialValue: config.networks.x ?? false }),
        ],
        submit: { label: "Save social settings", actionId: "save-social" },
      }),
    ],
  };
}

export const adminRoute = pluginRoute({
  methods: ["POST"],
  request: { body: "json" },
  handler: async (routeCtx, ctx) => {
    const input = routeCtx.input as BlockInteraction;

    if (input.type === "form_submit" && input.action_id === "save-social") {
      const current = await loadSocialConfig(ctx);
      const readToggle = (key: string, fallback: boolean) =>
        key in input.values ? Boolean(input.values[key]) : fallback;
      const next = SocialConfigSchema.parse({
        ...current,
        enabled: readToggle("enabled", current.enabled),
        networks: {
          bluesky: readToggle("networks:bluesky", current.networks.bluesky ?? false),
          mastodon: readToggle("networks:mastodon", current.networks.mastodon ?? false),
          linkedin: readToggle("networks:linkedin", current.networks.linkedin ?? false),
          x: readToggle("networks:x", current.networks.x ?? false),
        },
      });
      await saveSocialConfig(ctx, next);
      return dashboardResponse(next);
    }

    return dashboardResponse(await loadSocialConfig(ctx));
  },
});
