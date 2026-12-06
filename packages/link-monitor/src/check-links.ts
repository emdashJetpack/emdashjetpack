import type { PluginContext } from "emdash/plugin";

import { urlHostAllowed } from "./host-allowlist.js";
import { linkStatusKey, PENDING_URLS_KEY } from "./keys.js";
import {
	type LinkMonitorNetworkPolicy,
	UNRESTRICTED_NETWORK_POLICY,
} from "./network-policy.js";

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
	try {
		let response = await fetchWithMethod(ctx, url, "HEAD");
		if (response.status === 405 || response.status === 501) {
			response = await fetchWithMethod(ctx, url, "GET");
		}
		const result: LinkCheckResult = {
			url,
			ok: response.ok,
			statusCode: response.status,
			checkedAt,
		};
		await ctx.kv.set(linkStatusKey(url), result);
		return result;
	} catch {
		const result: LinkCheckResult = {
			url,
			ok: false,
			statusCode: 0,
			checkedAt,
			error: "fetch_failed",
		};
		await ctx.kv.set(linkStatusKey(url), result);
		return result;
	}
}

export async function drainPendingLinkChecks(ctx: PluginContext, batchSize = 12): Promise<number> {
	const pending = (await ctx.kv.get<string[]>(PENDING_URLS_KEY)) ?? [];
	if (pending.length === 0) return 0;

	const batch = pending.slice(0, batchSize);
	const remaining = pending.slice(batchSize);
	await ctx.kv.set(PENDING_URLS_KEY, remaining);

	for (const url of batch) {
		await checkOutboundUrl(ctx, url);
	}
	return batch.length;
}

export async function enqueueUrls(ctx: PluginContext, urls: string[]): Promise<void> {
	if (urls.length === 0) return;
	const pending = new Set((await ctx.kv.get<string[]>(PENDING_URLS_KEY)) ?? []);
	for (const url of urls) pending.add(url);
	await ctx.kv.set(PENDING_URLS_KEY, [...pending]);
}