import type { StorageCollection } from "emdash";
import type { PluginContext } from "emdash/plugin";

import { linkDestination } from "../../shared/src/content-links.ts";
import { sha256Hex } from "../../shared/src/index.ts";
import type { Entry } from "./link-index.js";

interface IncomingLink {
  source: string;
  destination: string;
  generation: string;
}

export const INCOMING_LINK_GENERATION = "state:incoming-link-generation";

export async function incomingLinkGeneration(ctx: PluginContext): Promise<string> {
  return (await ctx.kv.get<string>(INCOMING_LINK_GENERATION)) ?? "";
}

function incomingLinks(ctx: PluginContext): StorageCollection<IncomingLink> {
  return ctx.storage.incoming_links as StorageCollection<IncomingLink>;
}

function destinations(urls: string[], siteUrl?: string): Set<string> {
  if (!siteUrl || !URL.canParse(siteUrl)) return new Set();
  const origin = new URL(siteUrl).origin;
  return new Set(
    urls
      .map(linkDestination)
      .filter((target): target is string => Boolean(target?.startsWith(origin + "/"))),
  );
}

export async function syncIncomingLinks(
  ctx: PluginContext,
  entry: Entry,
  previousUrls: string[],
  urls: string[],
  previousSiteUrl: string,
): Promise<void> {
  const previous = destinations(previousUrls, previousSiteUrl);
  const current = destinations(urls, ctx.site.url);
  const source = `${entry.collection}:${entry.id}`;
  const generation = await incomingLinkGeneration(ctx);
  for (const destination of new Set([...previous, ...current])) {
    const id = await sha256Hex(JSON.stringify([source, destination]));
    if (current.has(destination)) {
      await incomingLinks(ctx).put(id, { source, destination, generation });
    } else {
      await incomingLinks(ctx).delete(id);
    }
  }
}

export async function hasIncomingLinks(
  ctx: PluginContext,
  collection: string,
  entryId: string,
  url: string,
): Promise<boolean> {
  const source = `${collection}:${entryId}`;
  const destination = linkDestination(url);
  if (!destination) return false;
  const generation = await incomingLinkGeneration(ctx);
  const { items } = await incomingLinks(ctx).query({
    where: { destination, generation },
    limit: 2,
  });
  return items.some(({ data }) => data.source !== source);
}
