import { blocks, elements, type BlockInteraction } from "@emdash-cms/blocks/server";
import type { NewsletterConfig } from "../../../shared/src/schemas.ts";
import { NewsletterConfigSchema } from "../../../shared/src/schemas.ts";
import { pluginRoute, type PluginContext } from "emdash/plugin";

import { loadNewsletterConfig, saveNewsletterConfig } from "../modules/config.js";
import { recentDigestJobs } from "../modules/digest.js";
import { subscribers } from "../modules/subscription-links.js";

async function dashboardResponse(ctx: PluginContext, config: NewsletterConfig) {
  const collection = subscribers(ctx);
  const [confirmed, pending, unsubscribed, digests] = await Promise.all([
    collection.count({ status: "confirmed" }),
    collection.count({ status: "pending" }),
    collection.count({ status: "unsubscribed" }),
    recentDigestJobs(ctx),
  ]);
  const total = confirmed + pending + unsubscribed;

  return {
    blocks: [
      blocks.header("Newsletter"),
      blocks.context(
        `Subscribers: ${total}. Confirmed: ${confirmed} · Pending: ${pending} · Unsubscribed: ${unsubscribed}.`,
      ),
      blocks.context(
        `Publish digest queues emails for confirmed subscribers on the "${config.digest.listId}" list when a post is published in: ${config.digest.collections.join(", ")}.`,
      ),
      blocks.header("Recent digest deliveries"),
      ...(digests.length === 0 ? [blocks.context("No digest jobs yet.")] : []),
      ...digests.map((job) =>
        blocks.context(
          `${job.title.slice(0, 120)} · Pending: ${job.pending.length + Number(Boolean(job.inFlight))} · Delivered: ${job.sent} · Failed: ${job.failed} · Uncertain: ${job.uncertain} · Skipped: ${job.skipped}`,
        ),
      ),
      blocks.form({
        blockId: "newsletter-settings",
        fields: [
          elements.toggle("digest:enabled", "Queue digest email on publish", {
            initialValue: config.digest.enabled,
          }),
        ],
        submit: { label: "Save newsletter settings", actionId: "save-newsletter" },
      }),
    ],
  };
}

export const adminRoute = pluginRoute({
  methods: ["POST"],
  request: { body: "json" },
  handler: async (routeCtx, ctx) => {
    const input = routeCtx.input as BlockInteraction;

    if (input.type === "form_submit" && input.action_id === "save-newsletter") {
      const current = await loadNewsletterConfig(ctx);
      const enabledKey = "digest:enabled";
      const enabled =
        enabledKey in input.values ? Boolean(input.values[enabledKey]) : current.digest.enabled;
      const next = NewsletterConfigSchema.parse({
        ...current,
        digest: { ...current.digest, enabled },
      });
      await saveNewsletterConfig(ctx, next);
      return {
        ...(await dashboardResponse(ctx, next)),
        toast: { message: "Newsletter settings saved", type: "success" as const },
      };
    }

    const config = await loadNewsletterConfig(ctx);
    return dashboardResponse(ctx, config);
  },
});
