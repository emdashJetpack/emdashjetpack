import {
  CrmContactRecordSchema,
  LeadSubmissionSchema,
  generateRandomToken,
  type CrmContactRecord,
} from "../../shared/src/index.ts";
import type { SandboxedPlugin } from "emdash/plugin";
import { pluginRoute } from "emdash/plugin";

interface ContactsStorage {
  query: (opts?: {
    where?: Record<string, unknown>;
    limit?: number;
  }) => Promise<{ items: Array<{ id: string; data: CrmContactRecord }> }>;
  put: (id: string, data: CrmContactRecord) => Promise<void>;
}

function getContactsStorage(ctx: { storage: unknown }): ContactsStorage {
  return (ctx.storage as { contacts: ContactsStorage }).contacts;
}

const plugin: SandboxedPlugin = {
  routes: {
    leads: pluginRoute({
      public: true,
      methods: ["POST"],
      request: { body: "json" },
      handler: async (routeCtx, ctx) => {
        const parsed = LeadSubmissionSchema.safeParse(routeCtx.input);
        if (!parsed.success) {
          return { ok: false, error: "invalid_payload" };
        }

        const submission = parsed.data;
        if (submission.website_url) {
          return { ok: false, error: "spam_rejected" };
        }

        const email = submission.email.toLowerCase();
        const collection = getContactsStorage(ctx);
        const existing = await collection.query({
          where: { email },
          limit: 1,
        });

        const now = new Date().toISOString();
        if (existing.items.length > 0) {
          const row = existing.items[0];
          if (!row) return { ok: false, error: "unexpected_state" };
          const merged = CrmContactRecordSchema.parse({
            ...row.data,
            name: submission.name ?? row.data.name,
            tags: [...new Set([...row.data.tags, ...submission.tags])],
            updatedAt: now,
            timeline: [
              ...row.data.timeline,
              {
                at: now,
                type: "form_submit" as const,
                summary: `Lead form (${submission.source})`,
              },
            ],
          });
          await collection.put(row.id, merged);
          return { ok: true, contactId: row.id, created: false };
        }

        const contactId = generateRandomToken(16);
        const record = CrmContactRecordSchema.parse({
          email,
          name: submission.name,
          stage: "lead",
          tags: submission.tags,
          source: submission.source,
          createdAt: now,
          updatedAt: now,
          timeline: [
            {
              at: now,
              type: "created",
              summary: `Lead captured (${submission.source})`,
            },
          ],
        });
        await collection.put(contactId, record);
        ctx.log.info("lead captured", { contactId, source: submission.source });
        return { ok: true, contactId, created: true };
      },
    }),
    health: {
      handler: async (_routeCtx, ctx) => ({
        ok: true,
        pluginId: ctx.plugin.id,
      }),
    },
  },
};

export default plugin;
