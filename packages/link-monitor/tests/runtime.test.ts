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

  it("groups a broken URL across published entries and links to the editors", async () => {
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

    const firstUrl = "https://example.com/shared";
    const secondUrl = "https://example.com/single";
    await host.http.respond(firstUrl, new Response(null, { status: 404 }));
    await host.http.respond(secondUrl, new Response(null, { status: 410 }));
    const entryIds = [];
    for (const [title, body] of [
      ["First", firstUrl],
      ["Second", `${firstUrl} ${secondUrl}`],
    ]) {
      const created = await host.actions.content.create("posts", { data: { title, body } });
      if (!created.success) throw new Error(created.error.message);
      const { id } = created.data.item;
      entryIds.push(id);
      const result = await host.actions.content.publish("posts", id);
      expect(result.success).toBe(true);
    }
    await host.waitForDeferredTasks();

    const unchecked = await host.admin.loadPage("/link-monitor");
    expect(unchecked.blocks).toContainEqual(expect.objectContaining({ text: "Unchecked" }));
    await host.transport.invokeHook("cron", {
      name: "check-links",
      scheduledAt: new Date().toISOString(),
    });

    const page = await host.admin.loadPage("/link-monitor");
    const rows = page.blocks.filter((block) => block.type === "section");
    expect(rows.map(({ text }) => text)).toEqual([
      "https://example.com/shared · HTTP 404 · 2 published entries",
      "https://example.com/single · HTTP 410 · 1 published entry",
    ]);

    const details = await host.admin.act("/link-monitor", "entries", { value: { url: firstUrl } });
    const targets = details.blocks
      .flatMap((block) => (block.type === "actions" ? block.elements : []))
      .filter((element) => element.type === "link")
      .map(({ target }) => target);
    expect(targets).toEqual(
      expect.arrayContaining(entryIds.map((id) => ({ kind: "content", collection: "posts", id }))),
    );
    expect(targets).toHaveLength(2);

    const unpublished = await host.actions.content.unpublish("posts", entryIds[0]!);
    expect(unpublished.success).toBe(true);
    await host.waitForDeferredTasks();
    const updated = await host.admin.act("/link-monitor", "entries", { value: { url: firstUrl } });
    expect(updated.blocks).toContainEqual(
      expect.objectContaining({ elements: [expect.objectContaining({ label: "Second" })] }),
    );
    expect(JSON.stringify(updated.blocks)).not.toContain(entryIds[0]);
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

it("paginates indexed issues and refreshes a published URL across scheduled ticks", async () => {
  const runtime = await createPluginRuntimeTestHost();
  host = runtime;
  await runtime.actions.plugin.activate();
  await runtime.fixtures.collection({
    slug: "posts",
    label: "Posts",
    fields: [
      { slug: "title", label: "Title", type: "string", required: true },
      { slug: "body", label: "Body", type: "text" },
    ],
  });
  const urls = Array.from({ length: 11 }, (_, offset) => `https://example.com/${10 + offset}`);
  const publish = async (slug: string, body: string) => {
    const created = await runtime.actions.content.create("posts", {
      slug,
      data: { title: slug, body },
    });
    if (!created.success) throw new Error(created.error.message);
    const { id } = created.data.item;
    const published = await runtime.actions.content.publish("posts", id);
    if (!published.success) throw new Error(published.error.message);
    return id;
  };
  const entryId = await publish("all-links", urls.join(" "));
  const sharedUrl = urls[0]!;
  const sharedId = await publish("shared-link", sharedUrl);
  await runtime.waitForDeferredTasks();

  const first = await runtime.admin.loadPage("/link-monitor");
  expect(first.blocks.filter(({ type }) => type === "section")).toHaveLength(10);
  expect(JSON.stringify(first.blocks)).toContain(`${sharedUrl} · 2 published entries`);
  const after = first.blocks
    .flatMap((block) => (block.type === "actions" ? block.elements : []))
    .find((element) => element.type === "button" && element.label === "Next");
  expect(after?.type).toBe("button");
  if (after?.type !== "button") throw new Error("Next page button missing");
  const next = await runtime.admin.act("/link-monitor", "report", { value: after.value });
  expect(next.blocks.filter(({ type }) => type === "section")).toHaveLength(1);
  expect(JSON.stringify(next.blocks)).toContain(urls.at(-1));

  const read = async (route: "report" | "catalog", id: string) => {
    const response = await runtime.actions.routes.request(route, {
      method: "GET",
      url: `https://plugin.test/_emdash/api/plugins/emdashjetpack-link-monitor/${route}?collection=posts&id=${id}`,
    });
    expect(response.status).toBe(200);
    return response.json();
  };
  const clock = Date.now();
  for (const [index, status] of [200, 404, 200].entries()) {
    for (const url of urls) {
      await runtime.http.respond(
        url,
        new Response(null, { status: url === sharedUrl ? status : 404 }),
      );
    }
    for (let batch = 0; batch < 2; batch++) {
      await runtime.transport.invokeHook("cron", {
        name: "check-links",
        scheduledAt: new Date(clock + (25 * index + batch) * 60 * 60_000).toISOString(),
      });
    }
    expect(await read("report", sharedId)).toMatchObject({
      success: true,
      data: { links: [{ url: sharedUrl, statusCode: status }] },
    });
  }

  for (const id of [entryId, sharedId]) {
    const unpublished = await runtime.actions.content.unpublish("posts", id);
    expect(unpublished.success).toBe(true);
    await runtime.waitForDeferredTasks();
    expect(await read("report", id)).toEqual({ success: true, data: { links: [] } });
    expect(await read("catalog", id)).toEqual({ success: true, data: { urls: [] } });
  }
  expect(await read("report", "missing")).toEqual({ success: true, data: { links: [] } });
  const before = runtime.http.requests().length;
  await runtime.transport.invokeHook("cron", {
    name: "check-links",
    scheduledAt: new Date(clock + 100 * 60 * 60_000).toISOString(),
  });
  expect(runtime.http.requests()).toHaveLength(before);
});
