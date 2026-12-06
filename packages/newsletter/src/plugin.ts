import { pluginRoute, type SandboxedPlugin } from "emdash/plugin";

import {
  generateRandomToken,
  NewsletterSubscribeSchema,
  sha256Hex,
  SubscriberRecordSchema,
} from "../../shared/src/index.ts";
import { adminRoute } from "./admin/dashboard.js";
import {
  deliverPublishDigests,
  DIGEST_TASK,
  enqueuePublishDigest,
  schedulePublishDigests,
} from "./modules/digest.js";
import {
  subscribers,
  subscriptionActionRoute,
  subscriptionLink,
  subscriptionLinkRoute,
} from "./modules/subscription-links.js";

const plugin: SandboxedPlugin = {
  hooks: {
    "plugin:activate": (_event, ctx) => schedulePublishDigests(ctx),
    "plugin:deactivate": async (_event, ctx) => {
      await ctx.cron?.cancel(DIGEST_TASK);
    },
    "content:afterPublish": (event, ctx) => enqueuePublishDigest(ctx, event),
    cron: async ({ name }, ctx) => {
      if (name === DIGEST_TASK) await deliverPublishDigests(ctx);
    },
  },
  routes: {
    admin: adminRoute,
    subscribe: pluginRoute({
      public: true,
      methods: ["POST"],
      request: { body: "json", maxBytes: 2048 },
      handler: async ({ input, request }, ctx) => {
        const parsed = NewsletterSubscribeSchema.safeParse(input);
        if (!parsed.success) return { ok: false, error: "invalid_payload" };
        if (!ctx.email) return { ok: false, error: "email_unavailable" };

        const email = parsed.data.email.toLowerCase();
        const collection = subscribers(ctx);
        const {
          items: [existing],
        } = await collection.query({ where: { email }, limit: 1 });
        const id = existing?.id ?? (await sha256Hex(email));
        const confirmToken = generateRandomToken();
        const url = subscriptionLink(ctx, "confirm", confirmToken, request.url);

        for (let attempt = 0; attempt < 4; attempt++) {
          const current = await collection.getVersioned(id);
          const prior = current && SubscriberRecordSchema.parse(current.value);
          if (prior && prior.listId !== parsed.data.listId) {
            return { ok: false, error: "list_mismatch" };
          }
          if (prior?.status === "confirmed") {
            return { ok: true, status: "confirmed" };
          }

          const now = new Date().toISOString();
          const record = SubscriberRecordSchema.parse({
            ...(prior ?? {
              email,
              listId: parsed.data.listId,
              unsubscribeToken: generateRandomToken(),
              createdAt: now,
            }),
            status: "pending",
            ...(prior?.status === "unsubscribed" && { unsubscribeToken: generateRandomToken() }),
            confirmToken,
            updatedAt: now,
          });
          const updated = await collection.compareAndSet(id, current?.revision ?? null, record);
          if (!updated.applied) continue;

          const site = ctx.site.name || "this site";
          await ctx.email.send({
            to: email,
            subject: `Confirm your subscription to ${site}`,
            text: `Open this link to confirm your subscription:\n\n${url}\n\nIf you did not request this, ignore this email.`,
          });
          return { ok: true, status: "pending" };
        }
        throw new Error("Subscription changed. Please try again.");
      },
    }),
    confirm: subscriptionLinkRoute("confirm"),
    unsubscribe: subscriptionLinkRoute("unsubscribe"),
    "subscription-action": subscriptionActionRoute,
    health: {
      handler: async (_routeCtx, ctx) => ({ ok: true, pluginId: ctx.plugin.id }),
    },
  },
};

export default plugin;
