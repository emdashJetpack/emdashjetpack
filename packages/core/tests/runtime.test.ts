import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { createPluginRuntimeTestHost, type PluginRuntimeTestHost } from "@emdash-cms/plugin-test";

import { fetchJetpackRelatedPosts } from "../../astro/src/related-posts.ts";
import { sha256Hex, STORAGE_KEYS } from "../../shared/src/index.ts";

let host: PluginRuntimeTestHost | undefined;

afterEach(async () => {
  await host?.dispose();
  host = undefined;
});

describe("runtime integration", () => {
  it("indexes a published post for related posts", async () => {
    host = await createPluginRuntimeTestHost();
    await host.actions.plugin.activate();
    await host.fixtures.collection({
      slug: "posts",
      label: "Posts",
      fields: [{ slug: "title", label: "Title", type: "string", required: true }],
    });

    const created = await host.actions.content.create("posts", {
      data: { title: "Hello world" },
    });
    if (!created.success) {
      throw new Error(created.error.message);
    }

    const entryId = created.data.item.id;
    const published = await host.actions.content.publish("posts", entryId);
    if (!published.success) {
      throw new Error(published.error.message);
    }

    await host.waitForDeferredTasks();

    const indexed = await host.inspect.kv.get(STORAGE_KEYS.relatedIndexEntry("posts", entryId));
    expect(indexed).toMatchObject({
      collection: "posts",
      id: entryId,
      title: "Hello world",
    });
    expect(typeof (indexed as { slug?: string }).slug).toBe("string");
  });

  it("ranks related posts by shared taxonomy terms", async () => {
    host = await createPluginRuntimeTestHost();
    await host.actions.plugin.activate();
    await host.fixtures.collection({
      slug: "posts",
      label: "Posts",
      fields: [{ slug: "title", label: "Title", type: "string", required: true }],
    });
    await host.fixtures.taxonomyDefinition({
      name: "tag",
      label: "Tags",
      collections: ["posts"],
    });
    await host.fixtures.taxonomy({
      name: "tag",
      slug: "news",
      label: "News",
    });

    const createEntry = async (title: string) => {
      const created = await host!.actions.content.create("posts", {
        data: { title },
        taxonomies: { tag: ["news"] },
      });
      if (!created.success) throw new Error(created.error.message);
      const entryId = created.data.item.id;
      const published = await host!.actions.content.publish("posts", entryId);
      if (!published.success) throw new Error(published.error.message);
      return entryId;
    };

    const postA = await createEntry("Post A");
    const postB = await createEntry("Post B");
    await host.waitForDeferredTasks();

    const url = `https://plugin.test/_emdash/api/plugins/emdashjetpack/related?id=${postA}`;
    const related = await host.actions.routes.request("related", { method: "GET", url });
    expect(await related.clone().json()).toMatchObject({
      success: true,
      data: {
        items: [{ id: postB, score: 1, url: await host.inspect.content.publicUrl("posts", postB) }],
      },
    });

    const fetchRelated = vi.spyOn(globalThis, "fetch").mockResolvedValue(related);
    try {
      expect(await fetchJetpackRelatedPosts("https://plugin.test", postA)).toMatchObject([
        { id: postB, title: "Post B", score: 1 },
      ]);
    } finally {
      fetchRelated.mockRestore();
    }

    const unpublished = await host.actions.content.unpublish("posts", postB);
    expect(unpublished.success).toBe(true);
    await host.waitForDeferredTasks();
    expect(await host.inspect.kv.get(STORAGE_KEYS.relatedIndexEntry("posts", postB))).toBeNull();
    const refreshed = await host.actions.routes.request("related", { method: "GET", url });
    expect(await refreshed.json()).toMatchObject({ success: true, data: { items: [] } });
  });

  it("counts concurrent HTTP beacons without dropping accepted views", async () => {
    const runtime = await createPluginRuntimeTestHost();
    host = runtime;
    await runtime.actions.plugin.activate();
    const path = "/blog/concurrent";
    const date = new Date().toISOString().slice(0, 10);
    const responses = await Promise.all(
      Array.from({ length: 6 }, () =>
        runtime.actions.routes.request("beacon", {
          headers: { Origin: "https://plugin.test" },
          body: { path },
        }),
      ),
    );
    for (const response of responses) {
      expect(await response.json()).toEqual({ success: true, data: { accepted: true } });
    }
    const key = STORAGE_KEYS.analyticsDailyRollup(date, await sha256Hex(path));
    expect(await runtime.inspect.kv.get(key)).toMatchObject({ path, views: 6 });
  });

  it("prunes old analytics rollups and stores only the pathname", async () => {
    host = await createPluginRuntimeTestHost();
    await host.actions.plugin.activate();
    const old = STORAGE_KEYS.analyticsDailyRollup("2000-01-01", "old");
    await host.fixtures.plugin.kv(old, { path: "/old", views: 5, date: "2000-01-01" });
    const response = await host.actions.routes.request("beacon", {
      headers: { Origin: "https://plugin.test" },
      body: { path: "/article?utm_source=example#heading" },
    });
    expect(await response.json()).toEqual({ success: true, data: { accepted: true } });
    const date = new Date().toISOString().slice(0, 10);
    const current = STORAGE_KEYS.analyticsDailyRollup(date, await sha256Hex("/article"));
    await host.transport.invokeHook("cron", { name: "prune-analytics" });
    expect(await host.inspect.kv.get(old)).toBeNull();
    expect(await host.inspect.kv.get(current)).toMatchObject({ path: "/article", views: 1 });
  });

  it("renders the Jetpack admin settings page", async () => {
    host = await createPluginRuntimeTestHost();
    await host.actions.plugin.activate();

    const page = await host.admin.loadPage("/jetpack");
    expect(page.blocks.some((block) => block.type === "header")).toBe(true);
    expect(page.blocks.some((block) => block.type === "form")).toBe(true);
  });
});
