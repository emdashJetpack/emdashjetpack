import { afterEach, describe, expect, it } from "vite-plus/test";

import { createPluginRuntimeTestHost, type PluginRuntimeTestHost } from "@emdash-cms/plugin-test";

import { STORAGE_KEYS } from "../../shared/src/index.ts";
import { DIGEST_TASK } from "../src/modules/digest.js";

let host: PluginRuntimeTestHost | undefined;

afterEach(async () => {
  await host?.dispose();
  host = undefined;
});

async function subscribe(host: PluginRuntimeTestHost, email: string) {
  const response = await host.actions.routes.request("subscribe", {
    headers: { Origin: "https://plugin.test" },
    body: { email, listId: "default" },
  });
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ success: true, data: { ok: true, status: "pending" } });

  const messages = await host.inspect.email();
  const url = String(messages.at(-1)?.text).match(/https:\/\/[^\s]+/)?.[0];
  if (!url) throw new Error("Confirmation email did not contain a link");
  return url;
}

function submitAction(host: PluginRuntimeTestHost, action: string, token: string) {
  return host.actions.routes.request("subscription-action", {
    headers: { Origin: "https://plugin.test" },
    rawBody: new URLSearchParams({ action, token }),
  });
}

describe("double opt-in", () => {
  it("keeps email link visits read-only and confirms only the current token on POST", async () => {
    host = await createPluginRuntimeTestHost();
    await host.actions.plugin.activate();

    const first = new URL(await subscribe(host, "reader@example.com"));
    const latest = new URL(await subscribe(host, "reader@example.com"));
    const visit = await host.actions.routes.request("confirm", { method: "GET", url: latest.href });
    expect(visit.status).toBe(303);
    expect(visit.headers.get("Location")).toMatch(/^\/jetpack\/newsletter\?action=confirm/);

    const pending = await host.inspect.storage.list<{ status: string; unsubscribeToken: string }>(
      "subscribers",
    );
    expect(pending).toHaveLength(1);
    expect(pending[0]?.data.status).toBe("pending");

    const superseded = await submitAction(host, "confirm", first.searchParams.get("token")!);
    expect(superseded.headers.get("Location")).toBe("/jetpack/newsletter?result=invalid");
    const confirmed = await submitAction(host, "confirm", latest.searchParams.get("token")!);
    expect(confirmed.status).toBe(303);
    expect(confirmed.headers.get("Location")).toBe("/jetpack/newsletter?result=confirmed");
    expect(await host.inspect.storage.get("subscribers", pending[0]!.id)).toMatchObject({
      status: "confirmed",
    });

    const unsubscribeToken = pending[0]!.data.unsubscribeToken;
    await host.actions.routes.request("unsubscribe", {
      method: "GET",
      url: `https://plugin.test/_emdash/api/plugins/emdashjetpack-newsletter/unsubscribe?token=${unsubscribeToken}`,
    });
    expect(await host.inspect.storage.get("subscribers", pending[0]!.id)).toMatchObject({
      status: "confirmed",
    });
    const unsubscribed = await submitAction(host, "unsubscribe", unsubscribeToken);
    expect(unsubscribed.headers.get("Location")).toBe("/jetpack/newsletter?result=unsubscribed");
    expect(await host.inspect.storage.get("subscribers", pending[0]!.id)).toMatchObject({
      status: "unsubscribed",
    });
  });

  it("renders the newsletter admin dashboard", async () => {
    host = await createPluginRuntimeTestHost();
    await host.actions.plugin.activate();

    await host.transport.invokeRoute("subscribe", {
      email: "admin-test@example.com",
      listId: "default",
    });

    const page = await host.admin.loadPage("/newsletter");
    expect(page.blocks.some((block) => block.type === "header")).toBe(true);
    const context = page.blocks
      .filter((block) => block.type === "context")
      .map((block) => String((block as { text?: string }).text ?? ""));
    expect(context.join(" ")).toMatch(/Pending/);
  });

  it("queues a publish digest, then sends it once through the scheduled task", async () => {
    host = await createPluginRuntimeTestHost();
    await host.actions.plugin.activate();
    await host.fixtures.collection({
      slug: "posts",
      label: "Posts",
      fields: [{ slug: "title", label: "Title", type: "string", required: true }],
    });

    await host.fixtures.plugin.kv(STORAGE_KEYS.newsletterConfig(), {
      digest: {
        enabled: true,
        collections: ["posts"],
        listId: "default",
        maxRecipients: 50,
      },
    });

    const url = new URL(await subscribe(host, "digest@example.com"));
    const confirmed = await submitAction(host, "confirm", url.searchParams.get("token")!);
    expect(confirmed.headers.get("Location")).toBe("/jetpack/newsletter?result=confirmed");

    const created = await host.actions.content.create("posts", {
      data: { title: "Digest me" },
    });
    if (!created.success) throw new Error(created.error.message);
    const entryId = created.data.item.id;
    const published = await host.actions.content.publish("posts", entryId);
    if (!published.success) throw new Error(published.error.message);
    await host.waitForDeferredTasks();

    expect(await host.inspect.email()).toHaveLength(1);
    const jobs = await host.inspect.storage.list("digest_jobs");
    expect(jobs).toHaveLength(1);
    expect(jobs[0]?.data).toMatchObject({ status: "queued", sent: 0 });
    expect(await host.inspect.scheduledTasks()).toContainEqual(
      expect.objectContaining({ name: DIGEST_TASK }),
    );
    await host.restart();
    host.scheduled.setTime(new Date(Date.now() + 2 * 60_000));
    await host.scheduled.run();
    await host.waitForDeferredTasks();

    const run = () =>
      host!.transport.invokeHook("cron", {
        name: DIGEST_TASK,
        scheduledAt: new Date().toISOString(),
      });
    await run();
    await run();
    const [completed] = await host.inspect.storage.list("digest_jobs");
    expect(completed?.data).toMatchObject({ status: "completed", sent: 1, pending: [] });
    expect(await host.inspect.email()).toHaveLength(2);

    const messages = await host.inspect.email();
    const digest = messages.find(
      (message) =>
        String((message as { to?: string }).to ?? "") === "digest@example.com" &&
        String((message as { subject?: string }).subject ?? "").includes("Digest me"),
    );
    expect(String(digest?.text)).toMatch(/Unsubscribe: https:\/\//);
  });
});
