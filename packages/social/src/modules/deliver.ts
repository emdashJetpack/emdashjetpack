import { STORAGE_KEYS } from "../../../shared/src/index.ts";
import type { PluginContext } from "emdash/plugin";
import type { SocialConfig } from "../../../shared/src/index.ts";
import type { SocialQueueItem } from "./queue.js";
import { loadSocialConfig } from "./config.js";

export const SYNDICATE_TASK = "social-syndicate";

export function syndicationUrl(itemUrl: string, config: SocialConfig, network: string): string {
  const url = new URL(itemUrl);
  url.searchParams.set("utm_source", config.utmSource);
  url.searchParams.set("utm_medium", config.utmMedium);
  url.searchParams.set("utm_campaign", config.utmCampaign);
  url.searchParams.set("utm_content", network);
  return url.href;
}

export async function scheduleSocialSyndication(ctx: PluginContext): Promise<void> {
  await ctx.cron?.schedule(SYNDICATE_TASK, { schedule: "* * * * *" });
}

export async function deliverQueuedSyndication(ctx: PluginContext): Promise<void> {
  const config = await loadSocialConfigForDeliver(ctx);
  if (!config.enabled) return;

  const prefix = "social:queue:";
  const listed = await ctx.kv.list(prefix);
  for (const row of listed) {
    const parsed = parseQueueItem(row.value);
    if (!parsed || parsed.status !== "queued" || !parsed.url) continue;

    const shareUrls: Record<string, string> = {};
    for (const network of parsed.networks) {
      shareUrls[network] = syndicationUrl(parsed.url, config, network);
    }

    ctx.log.info("social syndication prepared", {
      id: parsed.id,
      title: parsed.title,
      shareUrls,
    });

    const next: SocialQueueItem = {
      ...parsed,
      status: "sent",
    };
    await ctx.kv.set(STORAGE_KEYS.socialQueueItem(parsed.id), next);
  }
}

function parseQueueItem(value: unknown): SocialQueueItem | null {
  if (!value || typeof value !== "object") return null;
  const item = value as SocialQueueItem;
  if (typeof item.id !== "string" || !Array.isArray(item.networks)) return null;
  return item;
}

async function loadSocialConfigForDeliver(ctx: PluginContext): Promise<SocialConfig> {
  return loadSocialConfig(ctx);
}
