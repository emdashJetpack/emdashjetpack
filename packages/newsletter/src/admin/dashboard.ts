import { blocks, elements, type BlockInteraction } from "@emdash-cms/blocks/server";
import type { NewsletterConfig } from "../../../shared/src/schemas.ts";
import { NewsletterConfigSchema } from "../../../shared/src/schemas.ts";
import type { SubscriberRecord } from "../../../shared/src/schemas.ts";
import { pluginRoute } from "emdash/plugin";

import { loadNewsletterConfig, saveNewsletterConfig } from "../modules/config.js";

interface SubscribersStorage {
	query: (opts?: {
		where?: Record<string, unknown>;
		limit?: number;
	}) => Promise<{ items: Array<{ id: string; data: SubscriberRecord }> }>;
}

function subscribers(ctx: { storage: unknown }): SubscribersStorage {
	return (ctx.storage as { subscribers: SubscribersStorage }).subscribers;
}

async function countStatus(
	collection: SubscribersStorage,
	status: SubscriberRecord["status"],
): Promise<number> {
	const result = await collection.query({ where: { status }, limit: 500 });
	return result.items.length;
}

async function dashboardResponse(ctx: { storage: unknown }, config: NewsletterConfig) {
	const collection = subscribers(ctx);
	const [confirmed, pending, unsubscribed] = await Promise.all([
		countStatus(collection, "confirmed"),
		countStatus(collection, "pending"),
		countStatus(collection, "unsubscribed"),
	]);
	const total = confirmed + pending + unsubscribed;

	return {
		blocks: [
			blocks.header("Newsletter"),
			blocks.context(
				`Subscribers (per-status view capped at 500). Total rows: ${total}. Confirmed: ${confirmed} · Pending: ${pending} · Unsubscribed: ${unsubscribed}.`,
			),
			blocks.context(
				`Publish digest emails confirmed subscribers on the "${config.digest.listId}" list when a post is published in: ${config.digest.collections.join(", ")}.`,
			),
			blocks.form({
				blockId: "newsletter-settings",
				fields: [
					elements.toggle("digest:enabled", "Send digest email on publish", {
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