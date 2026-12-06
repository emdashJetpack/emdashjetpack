import type { PluginContext } from "emdash/plugin";

import { urlHostAllowed } from "./host-allowlist.js";
import { linkStatusKey, PENDING_URLS_KEY } from "./keys.js";
import { type LinkMonitorNetworkPolicy, UNRESTRICTED_NETWORK_POLICY } from "./network-policy.js";

let networkPolicy: LinkMonitorNetworkPolicy = UNRESTRICTED_NETWORK_POLICY;

export function setLinkCheckNetworkPolicy(policy: LinkMonitorNetworkPolicy): void {
  networkPolicy = policy;
}

function isUrlEligibleForCheck(url: string): boolean {
  if (networkPolicy.mode === "unrestricted") return true;
  return urlHostAllowed(url, networkPolicy.allowedHosts);
}

export interface LinkCheckResult {
  url: string;
  ok: boolean;
  statusCode: number;
  checkedAt: string;
  error?: string;
}

async function fetchWithMethod(
  ctx: PluginContext,
  url: string,
  method: "HEAD" | "GET",
): Promise<Response> {
  if (!ctx.http) {
    throw new Error("network_unavailable");
  }
  return ctx.http.fetch(url, {
    method,
    redirect: "follow",
  });
}

export async function checkOutboundUrl(ctx: PluginContext, url: string): Promise<LinkCheckResult> {
  const checkedAt = new Date().toISOString();
  if (!isUrlEligibleForCheck(url)) {
    const result: LinkCheckResult = {
      url,
      ok: false,
      statusCode: 0,
      checkedAt,
      error: "host_not_allowed",
    };
    await ctx.kv.set(linkStatusKey(url), result);
    return result;
  }
  let result: LinkCheckResult;
  try {
    let response = await fetchWithMethod(ctx, url, "HEAD");
    if (response.status === 405 || response.status === 501) {
      response = await fetchWithMethod(ctx, url, "GET");
    }
    result = { url, ok: response.ok, statusCode: response.status, checkedAt };
  } catch {
    result = { url, ok: false, statusCode: 0, checkedAt, error: "fetch_failed" };
  }
  await ctx.kv.set(linkStatusKey(url), result);
  return result;
}

interface PendingLink {
  url: string;
  ticket: string | null;
}

async function pendingLinks(ctx: PluginContext) {
  const current = await ctx.kv.getVersioned<Array<string | PendingLink>>(PENDING_URLS_KEY);
  return {
    revision: current?.revision ?? null,
    items: (current?.value ?? []).map((item) =>
      typeof item === "string" ? { url: item, ticket: null } : item,
    ),
  };
}

export async function drainPendingLinkChecks(ctx: PluginContext): Promise<number> {
  const pending = await pendingLinks(ctx);
  const batch = pending.items.slice(0, 6);
  if (batch.length === 0) return 0;

  for (const { url } of batch) {
    await checkOutboundUrl(ctx, url);
  }

  const completed = new Map(batch.map(({ url, ticket }) => [url, ticket]));
  for (let attempt = 0; attempt < 4; attempt++) {
    const current = await pendingLinks(ctx);
    const remaining = current.items.filter(({ url, ticket }) => completed.get(url) !== ticket);
    const saved = await ctx.kv.compareAndSet(PENDING_URLS_KEY, current.revision, remaining);
    if (saved.applied) return batch.length;
  }
  throw new Error("Link check queue changed. Retrying on the next scheduled run.");
}

export async function enqueueUrls(ctx: PluginContext, urls: string[]): Promise<void> {
  if (urls.length === 0) return;
  const ticket = crypto.randomUUID();
  for (let attempt = 0; attempt < 4; attempt++) {
    const pending = await pendingLinks(ctx);
    const byUrl = new Map(pending.items.map((item) => [item.url, item]));
    for (const url of urls) byUrl.set(url, { url, ticket });
    const saved = await ctx.kv.compareAndSet(PENDING_URLS_KEY, pending.revision, [
      ...byUrl.values(),
    ]);
    if (saved.applied) return;
  }
  throw new Error("Link check queue changed while adding published links.");
}
