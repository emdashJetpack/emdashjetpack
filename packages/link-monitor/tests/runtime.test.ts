import { afterEach, describe, expect, it } from "vite-plus/test";

import { createPluginRuntimeTestHost, type PluginRuntimeTestHost } from "@emdash-cms/plugin-test";

let host: PluginRuntimeTestHost | undefined;

afterEach(async () => {
  await host?.dispose();
  host = undefined;
});

describe("link catalog", () => {
  it("stores outbound URLs after publish", async () => {
    host = await createPluginRuntimeTestHost();
    await host.actions.plugin.activate();
    await host.fixtures.collection({
      slug: "posts",
      label: "Posts",
      fields: [
        { slug: "title", label: "Title", type: "string", required: true },
        { slug: "body", label: "Body", type: "text" },
      ],
    });

    const created = await host.actions.content.create("posts", {
      data: {
        title: "With link",
        body: "Read more at https://example.com/docs and https://other.test/x",
      },
    });
    if (!created.success) throw new Error(created.error.message);

    const entryId = created.data.item.id;
    const published = await host.actions.content.publish("posts", entryId);
    if (!published.success) throw new Error(published.error.message);

    await host.waitForDeferredTasks();

    const catalog = await host.transport.invokeRoute(
      "catalog",
      { collection: "posts", id: entryId },
      { method: "GET" },
    );
    expect(catalog).toEqual({
      urls: ["https://example.com/docs", "https://other.test/x"],
    });
  });

  it("backfills an existing published entry and removes its catalog on unpublish", async () => {
    host = await createPluginRuntimeTestHost();
    await host.actions.plugin.activate();
    await host.fixtures.collection({
      slug: "posts",
      label: "Posts",
      fields: [{ slug: "body", label: "Body", type: "text" }],
    });
    const published = await host.fixtures.content("posts", {
      slug: "existing-post",
      status: "published",
      publishedAt: new Date().toISOString(),
      data: { body: "See https://example.com/docs" },
    });
    const key = `lnk:entry:posts:${published.id}`;
    expect(await host.inspect.kv.get(key)).toBeNull();

    const task = (await host.inspect.scheduledTasks()).find(
      ({ name }) => name === "backfill-links",
    );
    expect(task).toBeDefined();
    host.scheduled.setTime(new Date(Date.now() + 6 * 60_000));
    await host.scheduled.run();
    await host.waitForDeferredTasks();
    expect(await host.inspect.kv.get(key)).toMatchObject({ urls: ["https://example.com/docs"] });

    const unpublished = await host.actions.content.unpublish("posts", published.id);
    expect(unpublished.success).toBe(true);
    await host.waitForDeferredTasks();
    expect(await host.inspect.kv.get(key)).toBeNull();
  });

  it("checks pending links on cron and exposes report", async () => {
    host = await createPluginRuntimeTestHost();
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
    await host.http.respond("https://other.test/x", new Response(null, { status: 404 }));

    const created = await host.actions.content.create("posts", {
      data: {
        title: "Cron check",
        body: "See https://example.com/docs and https://other.test/x",
      },
    });
    if (!created.success) throw new Error(created.error.message);
    const entryId = created.data.item.id;
    const published = await host.actions.content.publish("posts", entryId);
    if (!published.success) throw new Error(published.error.message);
    await host.waitForDeferredTasks();

    const tasks = await host.inspect.scheduledTasks();
    expect(tasks.some((task) => task.name === "check-links")).toBe(true);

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
    const links = (report as { links: Array<{ url: string; ok: boolean; statusCode: number }> })
      .links;
    expect(links).toHaveLength(2);
    const byUrl = Object.fromEntries(links.map((link) => [link.url, link]));
    expect(byUrl["https://example.com/docs"]?.ok).toBe(true);
    expect(byUrl["https://example.com/docs"]?.statusCode).toBe(200);
    expect(byUrl["https://other.test/x"]?.ok).toBe(false);
    expect(byUrl["https://other.test/x"]?.statusCode).toBe(404);
  });
});
