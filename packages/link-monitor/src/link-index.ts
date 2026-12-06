import type { StorageCollection } from "emdash";
import type { PluginContext } from "emdash/plugin";

import { sha256Hex } from "../../shared/src/index.ts";
import { checkOutboundUrl, type LinkCheckResult } from "./check-links.js";
import { urlHostAllowed } from "./host-allowlist.js";
import { linkStatusKey } from "./keys.js";
import type { LinkMonitorNetworkPolicy } from "./network-policy.js";

export type Entry = { collection: string; id: string };
export const REPORT_GROUPS = {
  0: "Broken",
  1: "Unchecked",
  2: "Outside the host allowlist",
  4: "Internal redirects",
} as const;
export type ReportGroup = keyof typeof REPORT_GROUPS;

interface LinkRow {
  url: string;
  entries: Entry[];
  group: ReportGroup | 3;
  sortKey: string;
  dueAt: number | null;
  result?: LinkCheckResult;
}

const HEALTHY = 3;
const DAY_MS = 24 * 60 * 60_000;
const CLAIM_MS = 30 * 60_000;

export function indexedLinks(ctx: PluginContext): StorageCollection<LinkRow> {
  return ctx.storage.report_links as StorageCollection<LinkRow>;
}

function classify(result?: LinkCheckResult): LinkRow["group"] {
  if (result?.error === "host_not_allowed") return 2;
  if (result?.ok) return result.redirectedTo ? 4 : HEALTHY;
  return result?.statusCode ? 0 : 1;
}

function withSortKey(row: Omit<LinkRow, "sortKey">): LinkRow {
  const inverseCount = String(Number.MAX_SAFE_INTEGER - row.entries.length).padStart(16, "0");
  return { ...row, sortKey: `${row.group}:${inverseCount}:${row.url}` };
}

export async function getIndexedLink(ctx: PluginContext, url: string) {
  return indexedLinks(ctx).get(await sha256Hex(url));
}

export async function updateLinkReference(
  ctx: PluginContext,
  policy: LinkMonitorNetworkPolicy,
  url: string,
  entry: Entry,
  present: boolean,
): Promise<void> {
  const links = indexedLinks(ctx);
  const id = await sha256Hex(url);
  const allowed = policy.mode === "unrestricted" || urlHostAllowed(url, policy.allowedHosts);
  for (let attempt = 0; attempt < 12; attempt++) {
    const current = await links.getVersioned(id);
    if (!current && !present) return;

    const entries = (current?.value.entries ?? []).filter(
      (ref) => ref.collection !== entry.collection || ref.id !== entry.id,
    );
    if (present) entries.push(entry);
    if (entries.length === 0 && current) {
      if ((await links.compareAndDelete(id, current.revision)).applied) return;
      continue;
    }

    const priorResult =
      current?.value.result ?? (await ctx.kv.get<LinkCheckResult>(linkStatusKey(url)));
    const result = allowed
      ? priorResult?.error === "host_not_allowed"
        ? undefined
        : (priorResult ?? undefined)
      : { url, ok: false, statusCode: 0, checkedAt: "", error: "host_not_allowed" };
    const updated = withSortKey({
      url,
      entries,
      group: classify(result),
      dueAt: allowed ? (current?.value.dueAt ?? 0) : null,
      ...(result ? { result } : {}),
    });
    if ((await links.compareAndSet(id, current?.revision ?? null, updated)).applied) return;
  }
  throw new Error("Link reference changed. Retry indexing the entry.");
}

export async function drainDueChecks(
  ctx: PluginContext,
  clock: number,
  policy: LinkMonitorNetworkPolicy,
): Promise<number> {
  const links = indexedLinks(ctx);
  const { items } = await links.query({
    where: { dueAt: { gte: 0, lte: clock } },
    orderBy: { dueAt: "asc" },
    limit: 6,
  });
  let processed = 0;
  for (const { id } of items) {
    const current = await links.getVersioned(id);
    const dueAt = current?.value.dueAt;
    if (!current || dueAt == null || dueAt > clock) continue;
    const claim = await links.compareAndSet(id, current.revision, {
      ...current.value,
      dueAt: clock + CLAIM_MS,
    });
    if (!claim.applied) continue;
    const result = await checkOutboundUrl(
      ctx,
      current.value.url,
      new Date(clock).toISOString(),
      policy,
    );
    for (let attempt = 0; attempt < 12; attempt++) {
      const latest = await links.getVersioned(id);
      if (!latest || latest.value.dueAt !== clock + CLAIM_MS) break;
      const saved = await links.compareAndSet(
        id,
        latest.revision,
        withSortKey({
          ...latest.value,
          result,
          group: classify(result),
          dueAt: clock + DAY_MS,
        }),
      );
      if (saved.applied) break;
    }
    processed += 1;
  }
  return processed;
}
