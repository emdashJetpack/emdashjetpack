import { STORAGE_KEYS } from "../../../shared/src/index.ts";
import type { PluginContext } from "emdash/plugin";
import type { SocialConfig } from "../../../shared/src/index.ts";

export interface SocialQueueItem {
  id: string;
  collection: string;
  entryId: string;
  slug: string | null;
  title: string;
  url: string | null;
  createdAt: string;
  status: "queued" | "sent" | "failed";
  networks: string[];
}

export async function enqueuePublishSyndication(
  ctx: PluginContext,
  config: SocialConfig,
  event: { collection: string; id: string; slug?: string | null; title?: string | null },
): Promise<void> {
  if (!config.enabled) return;
  const networks = (
    Object.entries(config.networks) as Array<[keyof SocialConfig["networks"], boolean]>
  )
    .filter(([, on]) => on)
    .map(([id]) => id);
  if (networks.length === 0) return;

  const url = ctx.content?.getPublicUrl
    ? await ctx.content.getPublicUrl(event.collection, event.id)
    : null;
  const id = `${event.collection}:${event.id}`;
  const item: SocialQueueItem = {
    id,
    collection: event.collection,
    entryId: event.id,
    slug: event.slug ?? null,
    title: event.title ?? "Untitled",
    url,
    createdAt: new Date().toISOString(),
    status: "queued",
    networks,
  };
  await ctx.kv.set(STORAGE_KEYS.socialQueueItem(id), item);
  ctx.log.info("social syndication queued", {
    id,
    collection: event.collection,
    entryId: event.id,
    networks,
  });
}
