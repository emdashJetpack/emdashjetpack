import { SCOPED_ALLOWED_HOSTS } from "../src/allowed-hosts.js";
import { afterEach, describe, expect, it } from "vite-plus/test";

import { createPluginRuntimeTestHost, type PluginRuntimeTestHost } from "@emdash-cms/plugin-test";

let host: PluginRuntimeTestHost | undefined;

afterEach(async () => {
  await host?.dispose();
  host = undefined;
});

describe("scoped link checks", () => {
  it("checks allowlisted hosts and skips others", async () => {
    host = await createPluginRuntimeTestHost();
    expect(host.manifest.allowedHosts).toEqual(SCOPED_ALLOWED_HOSTS);
    expect(host.manifest.capabilities).not.toContain("network:request:unrestricted");
    await host.actions.plugin.activate();
    await host.fixtures.collection({
      slug: "posts",
      label: "Posts",
      fields: [
        { slug: "title", label: "Title", type: "string", required: true },
        { slug: "body", label: "Body", type: "text" },
      ],
    });

    await host.http.respond("https://example.com/docs", new Response(null, { status: 200 }));

    const created = await host.actions.content.create("posts", {
      data: {
        title: "Scoped",
        body: "Allow https://example.com/docs deny https://denied.example.org/x",
      },
    });
    if (!created.success) throw new Error(created.error.message);
    const entryId = created.data.item.id;
    const published = await host.actions.content.publish("posts", entryId);
    if (!published.success) throw new Error(published.error.message);
    await host.waitForDeferredTasks();

    await host.transport.invokeHook("cron", {
      name: "check-links",
      scheduledAt: new Date().toISOString(),
    });
    await host.waitForDeferredTasks();

    const report = await host.transport.invokeRoute(
      "report",
      { collection: "posts", id: entryId },
      { method: "GET" },
    );
    const links = (report as { links: Array<{ url: string; ok: boolean; error?: string }> }).links;
    const allowed = links.find((link) => link.url === "https://example.com/docs");
    const denied = links.find((link) => link.url === "https://denied.example.org/x");
    expect(allowed?.ok).toBe(true);
    expect(denied?.error).toBe("host_not_allowed");
    expect(host.http.requests().map(({ url }) => url)).toEqual(["https://example.com/docs"]);
    const nextTick = new Date(Date.now() + 25 * 60 * 60_000);
    await host.http.respond("https://example.com/docs", new Response(null, { status: 404 }));
    await host.transport.invokeHook("cron", {
      name: "check-links",
      scheduledAt: nextTick.toISOString(),
    });
    expect(host.http.requests().map(({ url }) => url)).toEqual([
      "https://example.com/docs",
      "https://example.com/docs",
    ]);
    const broken = await host.admin.loadPage("/link-monitor");
    expect(JSON.stringify(broken.blocks)).toContain("HTTP 404 · 1 published entry");

    const unpublished = await host.actions.content.unpublish("posts", entryId);
    if (!unpublished.success) throw new Error(unpublished.error.message);
    await host.waitForDeferredTasks();
    expect(await host.inspect.storage.list("report_links")).toHaveLength(0);
  });

  it("groups hosts outside the allowlist separately", async () => {
    host = await createPluginRuntimeTestHost();
    await host.actions.plugin.activate();
    await host.transport.invokeHook("content:afterPublish", {
      collection: "posts",
      content: { id: "example", data: { body: "https://denied.example.org/x" } },
    });
    const page = await host.admin.loadPage("/link-monitor");
    expect(page.blocks).toContainEqual(
      expect.objectContaining({ type: "header", text: "Outside the host allowlist" }),
    );
    expect(page.blocks).not.toContainEqual(
      expect.objectContaining({ type: "header", text: "Broken" }),
    );
  });
});
