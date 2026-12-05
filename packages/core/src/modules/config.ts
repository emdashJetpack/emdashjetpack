import { CoreConfigSchema, STORAGE_KEYS, type CoreConfig } from "../../../shared/src/index.ts";
import type { PluginContext } from "emdash/plugin";

export async function loadCoreConfig(ctx: PluginContext): Promise<CoreConfig> {
	const raw = await ctx.kv.get<unknown>(STORAGE_KEYS.coreConfig());
	const parsed = CoreConfigSchema.safeParse(raw ?? {});
	return parsed.success ? parsed.data : CoreConfigSchema.parse({});
}

export async function saveCoreConfig(ctx: PluginContext, config: CoreConfig): Promise<void> {
	await ctx.kv.set(STORAGE_KEYS.coreConfig(), config);
}