import type { PluginContext } from "emdash/plugin";
import { expect, it, vi } from "vite-plus/test";

import { deliverPublishDigests } from "../src/modules/digest.js";

it("retries only failed recipients and bounds each batch", async () => {
  const recipients = ["one", "two", "three", "four", "five", "six"];
  let job = {
    collection: "posts",
    entryId: "post",
    title: "A post",
    listId: "default",
    createdAt: "2026-01-01T00:00:00.000Z",
    status: "queued",
    claimedUntil: 0,
    pending: recipients.map((id) => ({ id, attempts: id === "six" ? 2 : 0 })),
    inFlight: null,
    sent: 0,
    failed: 0,
    skipped: 0,
    uncertain: 0,
  };
  let rejectOnce = true;
  const send = vi.fn(async ({ to }: { to: string }) => {
    if (to === "six@example.com") throw new Error("Transport rejected the recipient");
    if (to === "two@example.com" && rejectOnce) {
      rejectOnce = false;
      throw new Error("Transport temporarily unavailable");
    }
  });
  let revision = 0;
  const ctx = {
    settings: { get: async () => ({ digest: { enabled: true } }) },
    email: { send },
    storage: {
      digest_jobs: {
        query: async () => ({
          items: job.status === "queued" ? [{ id: "job", data: structuredClone(job) }] : [],
        }),
        getVersioned: async () => ({ value: structuredClone(job), revision: String(revision) }),
        compareAndSet: async (_id: string, expected: string, value: typeof job) => {
          if (expected !== String(revision)) return { applied: false };
          job = structuredClone(value);
          revision += 1;
          return { applied: true, revision: String(revision) };
        },
      },
      subscribers: {
        get: async (id: string) => ({
          email: `${id}@example.com`,
          listId: "default",
          status: "confirmed",
          unsubscribeToken: "token",
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
        }),
      },
    },
    content: { getPublicUrl: async () => "https://example.com/posts/post" },
    site: { name: "Site" },
    log: { warn: vi.fn() },
    url: (path: string) => `https://example.com${path}`,
    plugin: { id: "emdashjetpack-newsletter" },
  } as unknown as PluginContext;

  await Promise.all([deliverPublishDigests(ctx), deliverPublishDigests(ctx)]);
  expect(send).toHaveBeenCalledTimes(5);
  expect(job).toMatchObject({
    status: "queued",
    claimedUntil: 0,
    sent: 4,
    pending: [
      { id: "six", attempts: 2 },
      { id: "two", attempts: 1 },
    ],
    inFlight: null,
  });

  await deliverPublishDigests(ctx);
  await deliverPublishDigests(ctx);
  expect(send.mock.calls.map(([{ to }]) => to)).toEqual(
    [...recipients, "two"].map((id) => `${id}@example.com`),
  );
  expect(job).toMatchObject({ status: "completed", sent: 5, pending: [], failed: 1 });
});
