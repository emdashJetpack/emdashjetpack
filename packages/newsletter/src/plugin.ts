import {
	NewsletterSubscribeSchema,
	SubscriberRecordSchema,
	type SubscriberRecord,
} from "../../shared/src/index.ts";
import { generateRandomToken } from "../../shared/src/index.ts";
import type { PluginContext, SandboxedPlugin } from "emdash/plugin";
import { pluginRoute } from "emdash/plugin";

import { adminRoute } from "./admin/dashboard.js";
import { sendPublishDigest } from "./modules/digest.js";

interface SubscribersStorage {
	query: (opts?: {
		where?: Record<string, unknown>;
		limit?: number;
	}) => Promise<{ items: Array<{ id: string; data: SubscriberRecord }> }>;
	put: (id: string, data: SubscriberRecord) => Promise<void>;
	get: (id: string) => Promise<SubscriberRecord | null>;
}

function subscribers(ctx: { storage: unknown }): SubscribersStorage {
	return (ctx.storage as { subscribers: SubscribersStorage }).subscribers;
}

function confirmLookupKey(token: string): string {
	return `sub:confirm:${token}`;
}

function unsubscribeLookupKey(token: string): string {
	return `sub:unsub:${token}`;
}

function pluginPublicRoute(ctx: PluginContext, route: string, query?: Record<string, string>): string {
	const path = `/_emdash/api/plugins/${ctx.plugin.id}/${route}`;
	const url = ctx.url(path);
	if (!query || Object.keys(query).length === 0) return url;
	return `${url}?${new URLSearchParams(query).toString()}`;
}

async function sendConfirmEmail(
	ctx: PluginContext,
	email: string,
	confirmToken: string,
): Promise<void> {
	if (!ctx.email) {
		ctx.log.warn("newsletter confirm email skipped: no email provider");
		return;
	}
	const confirmUrl = pluginPublicRoute(ctx, "confirm", { token: confirmToken });
	const siteName = ctx.site.name || "this site";
	await ctx.email.send({
		to: email,
		subject: `Confirm your subscription to ${siteName}`,
		text: `Confirm your subscription by opening this link:\n\n${confirmUrl}\n\nIf you did not request this, ignore this email.`,
	});
}

const plugin: SandboxedPlugin = {
	hooks: {
		"content:afterPublish": async (event, ctx) => {
			await sendPublishDigest(ctx, event);
		},
	},
	routes: {
		admin: adminRoute,
		subscribe: pluginRoute({
			public: true,
			methods: ["POST"],
			request: { body: "json" },
			handler: async (routeCtx, ctx) => {
				const parsed = NewsletterSubscribeSchema.safeParse(routeCtx.input);
				if (!parsed.success) {
					return { ok: false, error: "invalid_payload" };
				}
				const submission = parsed.data;
				if (submission.website_url) {
					return { ok: false, error: "spam_rejected" };
				}

				const email = submission.email.toLowerCase();
				const collection = subscribers(ctx);
				const existing = await collection.query({
					where: { email },
					limit: 1,
				});
				const now = new Date().toISOString();

				if (existing.items.length > 0) {
					const row = existing.items[0];
					if (!row) return { ok: false, error: "unexpected_state" };
					if (row.data.status === "confirmed") {
						return { ok: true, status: "confirmed" as const };
					}
					const confirmToken = generateRandomToken(24);
					const updated = SubscriberRecordSchema.parse({
						...row.data,
						status: "pending",
						confirmToken,
						updatedAt: now,
					});
					await collection.put(row.id, updated);
					await ctx.kv.set(confirmLookupKey(confirmToken), row.id);
					await sendConfirmEmail(ctx, email, confirmToken);
					return { ok: true, status: "pending" as const };
				}

				const subscriberId = generateRandomToken(16);
				const confirmToken = generateRandomToken(24);
				const unsubscribeToken = generateRandomToken(24);
				const record = SubscriberRecordSchema.parse({
					email,
					listId: submission.listId,
					status: "pending",
					confirmToken,
					unsubscribeToken,
					createdAt: now,
					updatedAt: now,
				});
				await collection.put(subscriberId, record);
				await ctx.kv.set(confirmLookupKey(confirmToken), subscriberId);
				await ctx.kv.set(unsubscribeLookupKey(unsubscribeToken), subscriberId);
				await sendConfirmEmail(ctx, email, confirmToken);
				return { ok: true, status: "pending" as const };
			},
		}),
		confirm: pluginRoute({
			public: true,
			methods: ["GET"],
			request: { body: "none" },
			handler: async (routeCtx, ctx) => {
				const query = routeCtx.input as { token?: string };
				const token = typeof query.token === "string" ? query.token : "";
				if (!token) return { ok: false, error: "missing_token" };

				const subscriberId = await ctx.kv.get<string>(confirmLookupKey(token));
				if (!subscriberId) return { ok: false, error: "invalid_token" };

				const collection = subscribers(ctx);
				const current = await collection.get(subscriberId);
				if (!current) return { ok: false, error: "not_found" };

				const now = new Date().toISOString();
				const updated = SubscriberRecordSchema.parse({
					...current,
					status: "confirmed",
					confirmToken: undefined,
					confirmedAt: now,
					updatedAt: now,
				});
				await collection.put(subscriberId, updated);
				await ctx.kv.delete(confirmLookupKey(token));
				return { ok: true, status: "confirmed" as const };
			},
		}),
		unsubscribe: pluginRoute({
			public: true,
			methods: ["GET"],
			request: { body: "none" },
			handler: async (routeCtx, ctx) => {
				const query = routeCtx.input as { token?: string };
				const token = typeof query.token === "string" ? query.token : "";
				if (!token) return { ok: false, error: "missing_token" };

				const subscriberId = await ctx.kv.get<string>(unsubscribeLookupKey(token));
				if (!subscriberId) return { ok: false, error: "invalid_token" };

				const collection = subscribers(ctx);
				const current = await collection.get(subscriberId);
				if (!current) return { ok: false, error: "not_found" };

				const now = new Date().toISOString();
				const updated = SubscriberRecordSchema.parse({
					...current,
					status: "unsubscribed",
					updatedAt: now,
				});
				await collection.put(subscriberId, updated);
				return { ok: true, status: "unsubscribed" as const };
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