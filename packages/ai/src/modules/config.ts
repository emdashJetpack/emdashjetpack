import { AiConfigSchema, STORAGE_KEYS, type AiConfig } from "../../../shared/src/index.ts";
import type { PluginContext } from "emdash/plugin";

export async function loadAiConfig(ctx: PluginContext): Promise<AiConfig> {
  const key = STORAGE_KEYS.aiConfig();
  const raw = (await ctx.settings.get<unknown>(key)) ?? (await ctx.kv.get<unknown>(key));
  const parsed = AiConfigSchema.safeParse(raw ?? {});
  return parsed.success ? parsed.data : AiConfigSchema.parse({});
}

export async function saveAiConfig(ctx: PluginContext, config: AiConfig): Promise<void> {
  await ctx.settings.set(STORAGE_KEYS.aiConfig(), config);
}
