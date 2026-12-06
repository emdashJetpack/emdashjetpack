import type { ContentStateChangeEvent, PluginContext } from "emdash/plugin";

import type { SubscriberRecord } from "../../../shared/src/schemas.ts";

import { loadNewsletterConfig } from "./config.js";

interface SubscribersStorage {
	query: (opts?: {
		where?: Record<string, unknown>;
		limit?: number;
	}) => Promise<{ items: Array<{ id: string; data: SubscriberRecord }> }>;
}

function subscribers(ctx: { storage: unknown }): SubscribersStorage {
	return (ctx.storage as { subscribers: SubscribersStorage }).subscribers;
}

function contentString(content: Record<string, unknown>, key: string): string | undefined {
	const value = content[key];
	return typeof value === "string" ? value : undefined;
}

export async function sendPublishDigest(
	ctx: PluginContext,
	event: ContentStateChangeEvent,
): Promise<void> {
	const config = await loadNewsletterConfig(ctx);
	const digest = config.digest;
	if (!digest.enabled) return;
	if (!digest.collections.includes(event.collection)) return;
	if (!ctx.email) {
		ctx.log.warn("newsletter digest skipped: no email provider");
		return;
	}
	if (!ctx.content?.getPublicUrl) {
		ctx.log.warn("newsletter digest skipped: content access unavailable");
		return;
	}

	const id = contentString(event.content, "id");
	if (!id) return;

	const fieldData =
		typeof event.content.data === "object" &&
		event.content.data !== null &&
		!Array.isArray(event.content.data)
			? (event.content.data as Record<string, unknown>)
			: {};

	const title =
		contentString(fieldData, "title") ?? contentString(event.content, "title") ?? "New post";
	const publicUrl = await ctx.content.getPublicUrl(event.collection, id);
	if (!publicUrl) return;

	const collection = subscribers(ctx);
	const confirmed = await collection.query({
		where: { status: "confirmed", listId: digest.listId },
		limit: digest.maxRecipients,
	});
	if (confirmed.items.length === 0) return;

	const siteName = ctx.site.name || "this site";
	const text = `${siteName} published: ${title}\n\n${publicUrl}\n`;

	for (const row of confirmed.items) {
		await ctx.email.send({
			to: row.data.email,
			subject: `New on ${siteName}: ${title}`,
			text,
		});
	}

	ctx.log.debug("newsletter digest sent", {
		collection: event.collection,
		id,
		recipients: confirmed.items.length,
	});
}