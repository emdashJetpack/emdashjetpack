import { STORAGE_KEYS } from "../../../shared/src/index.ts";
import type { PluginContext } from "emdash/plugin";

import { loadMembershipsConfig } from "./config.js";

export interface MemberSessionRecord {
  subscriptionId: string;
  status: string;
  expiresAt: string;
}

export async function readMemberSession(
  ctx: PluginContext,
  sessionToken: string | undefined,
): Promise<
  | { ok: true; active: true; session: MemberSessionRecord }
  | { ok: true; active: false; reason: "missing" | "expired" | "inactive" }
  | { ok: false; error: string }
> {
  if (!sessionToken) {
    return { ok: true, active: false, reason: "missing" };
  }

  const raw = await ctx.kv.get<unknown>(STORAGE_KEYS.membershipSession(sessionToken));
  if (!raw || typeof raw !== "object" || raw === null) {
    return { ok: true, active: false, reason: "missing" };
  }

  const session = raw as MemberSessionRecord;
  if (typeof session.expiresAt !== "string" || typeof session.status !== "string") {
    return { ok: false, error: "invalid_session" };
  }

  const expiry = Date.parse(session.expiresAt);
  if (!Number.isFinite(expiry) || typeof session.subscriptionId !== "string") {
    return { ok: false, error: "invalid_session" };
  }
  if (expiry <= Date.now()) {
    await ctx.kv.delete(STORAGE_KEYS.membershipSession(sessionToken));
    return { ok: true, active: false, reason: "expired" };
  }

  const config = await loadMembershipsConfig(ctx);
  if (!config.dashcommerce.activeStatuses.includes(session.status)) {
    return { ok: true, active: false, reason: "inactive" };
  }

  return { ok: true, active: true, session };
}
