import { STORAGE_KEYS } from "../../../shared/src/index.ts";
import { NewsletterConfigSchema, type NewsletterConfig } from "../../../shared/src/schemas.ts";
import type { PluginContext } from "emdash/plugin";

export async function loadNewsletterConfig(ctx: PluginContext): Promise<NewsletterConfig> {
	const raw = await ctx.kv.get<unknown>(STORAGE_KEYS.newsletterConfig());
	const parsed = NewsletterConfigSchema.safeParse(raw ?? {});
	return parsed.success ? parsed.data : NewsletterConfigSchema.parse({});
}

export async function saveNewsletterConfig(
	ctx: PluginContext,
	config: NewsletterConfig,
): Promise<void> {
	await ctx.kv.set(STORAGE_KEYS.newsletterConfig(), NewsletterConfigSchema.parse(config));
}