import type { PluginContext } from "emdash/plugin";

import { urlHostAllowed } from "./host-allowlist.js";
import { linkStatusKey } from "./keys.js";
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

export async function checkOutboundUrl(
  ctx: PluginContext,
  url: string,
  checkedAt: string,
): Promise<LinkCheckResult> {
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
