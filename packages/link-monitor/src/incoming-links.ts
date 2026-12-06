import type { StorageCollection } from "emdash";
import type { PluginContext } from "emdash/plugin";

import { linkDestination } from "../../shared/src/content-links.ts";
import { sha256Hex } from "../../shared/src/index.ts";
import type { Entry } from "./link-index.js";

interface IncomingLink {
  source: string;
  destination: string;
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
): Promise<void> {
  const previous = destinations(previousUrls, ctx.site.url);
  const current = destinations(urls, ctx.site.url);
  const source = `${entry.collection}:${entry.id}`;
  for (const destination of new Set([...previous, ...current])) {
    const id = await sha256Hex(JSON.stringify([source, destination]));
    if (current.has(destination)) {
      await incomingLinks(ctx).put(id, { source, destination });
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
  const { items } = await incomingLinks(ctx).query({
    where: { destination },
    limit: 2,
  });
  return items.some(({ data }) => data.source !== source);
}
