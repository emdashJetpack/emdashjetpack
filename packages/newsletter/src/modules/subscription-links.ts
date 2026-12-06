import { pluginResponse, pluginRoute, type PluginContext } from "emdash/plugin";

import { SubscriberRecordSchema } from "../../../shared/src/schemas.ts";

type Action = "confirm" | "unsubscribe";
const pagePath = "/jetpack/newsletter";
const tokenPattern = /^[a-f0-9]{48}$/;

type SubscriberStorage = PluginContext["storage"][string];
export function subscribers(ctx: PluginContext) {
  return ctx.storage.subscribers as Omit<SubscriberStorage, "getVersioned"> & {
    getVersioned(id: string): Promise<{ value: unknown; revision: string } | null>;
  };
}

export function subscriptionLink(
  ctx: PluginContext,
  action: Action,
  token: string,
  requestUrl?: string,
): string {
  const path = ctx.url(`/_emdash/api/plugins/${ctx.plugin.id}/${action}`);
  const url = requestUrl ? new URL(path, requestUrl).href : path;
  return `${url}?${new URLSearchParams({ token })}`;
}

function redirect(query: Record<string, string>) {
  return pluginResponse({
    status: 303,
    headers: { Location: `${pagePath}?${new URLSearchParams(query)}` },
  });
}

export function subscriptionLinkRoute(action: Action) {
  return pluginRoute({
    public: true,
    methods: ["GET"],
    request: { body: "none" },
    response: "raw",
    handler: async ({ input }) => {
      const token = input.token;
      return typeof token === "string" && tokenPattern.test(token)
        ? redirect({ action, token })
        : redirect({ result: "invalid" });
    },
  });
}

export const subscriptionActionRoute = pluginRoute({
  public: true,
  methods: ["POST"],
  request: { body: "form-data", maxBytes: 1024 },
  response: "raw",
  handler: async ({ input }, ctx) => {
    const action = input.entries.find((entry) => entry.name === "action");
    const token = input.entries.find((entry) => entry.name === "token");
    if (
      action?.kind !== "text" ||
      (action.value !== "confirm" && action.value !== "unsubscribe") ||
      token?.kind !== "text" ||
      !tokenPattern.test(token.value)
    )
      return redirect({ result: "invalid" });

    const confirming = action.value === "confirm";
    const field = confirming ? "confirmToken" : "unsubscribeToken";
    const collection = subscribers(ctx);
    const {
      items: [row],
    } = await collection.query({ where: { [field]: token.value }, limit: 1 });
    if (!row) return redirect({ result: "invalid" });

    for (let attempt = 0; attempt < 4; attempt++) {
      const current = await collection.getVersioned(row.id);
      if (!current) return redirect({ result: "invalid" });
      const parsed = SubscriberRecordSchema.safeParse(current.value);
      if (!parsed.success) return redirect({ result: "invalid" });
      const subscriber = parsed.data;
      if (subscriber[field] !== token.value) return redirect({ result: "invalid" });
      if (confirming && subscriber.status !== "pending") return redirect({ result: "invalid" });
      if (!confirming && subscriber.status === "unsubscribed") {
        return redirect({ result: "unsubscribed" });
      }
      const now = new Date().toISOString();
      const { confirmToken: _usedToken, ...record } = subscriber;
      const result = confirming ? "confirmed" : "unsubscribed";
      const updated = await collection.compareAndSet(row.id, current.revision, {
        ...record,
        status: result,
        updatedAt: now,
        ...(confirming ? { confirmedAt: now } : {}),
      });
      if (updated.applied) return redirect({ result });
    }
    throw new Error("Subscription changed. Please try again.");
  },
});
