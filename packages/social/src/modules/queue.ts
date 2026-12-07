import type { StorageCollection } from "emdash";
import type { PluginContext } from "emdash/plugin";
import { sha256Hex, type SocialConfig } from "../../../shared/src/index.ts";

export interface SocialDelivery {
  collection: string;
  entryId: string;
  title: string;
  destination: string;
  endpointHash: string;
  createdAt: string;
  dueAt: number;
  attempts: number;
  status: "pending" | "sending" | "delivered" | "failed" | "uncertain";
  unavailableReason?: "entry_unpublished" | "public_url_unavailable";
  lastHttpStatus?: number;
}

export function deliveries(ctx: PluginContext): StorageCollection<SocialDelivery> {
  return ctx.storage.deliveries as StorageCollection<SocialDelivery>;
}

export async function enqueuePublishSyndication(
  ctx: PluginContext,
  config: SocialConfig,
  event: { collection: string; id: string; publication: unknown; title: string },
): Promise<void> {
  if (!config.enabled || config.destinations.length === 0) return;
  const createdAt = new Date().toISOString();
  for (const destination of config.destinations) {
    const id = await sha256Hex(
      JSON.stringify([event.collection, event.id, event.publication, destination.name]),
    );
    await deliveries(ctx).compareAndSet(id, null, {
      collection: event.collection,
      entryId: event.id,
      title: event.title,
      destination: destination.name,
      endpointHash: await sha256Hex(destination.url),
      createdAt,
      dueAt: 0,
      attempts: 0,
      status: "pending",
    });
  }
}
