import { afterEach, describe, expect, it } from "vite-plus/test";

import { createPluginRuntimeTestHost, type PluginRuntimeTestHost } from "@emdash-cms/plugin-test";
import { STORAGE_KEYS } from "../../shared/src/index.ts";
import { SYNDICATE_TASK } from "../src/modules/deliver.js";

let host: PluginRuntimeTestHost | undefined;

afterEach(async () => {
  await host?.dispose();
  host = undefined;
});

describe("social queue", () => {
  it("queues a publish when social syndication is enabled", async () => {
    host = await createPluginRuntimeTestHost();
    await host.actions.plugin.activate();
    await host.fixtures.plugin.kv(STORAGE_KEYS.socialConfig(), {
      enabled: true,
      networks: { bluesky: true, mastodon: false, linkedin: false, x: false },
      utmSource: "jetpack",
      utmMedium: "social",
      utmCampaign: "syndication",
    });
    await host.fixtures.collection({
      slug: "posts",
      label: "Posts",
      fields: [{ slug: "title", label: "Title", type: "string", required: true }],
    });
    const created = await host.actions.content.create("posts", {
      data: { title: "Hello social" },
    });
    if (!created.success) throw new Error(created.error.message);
    const entryId = created.data.item.id;
    const published = await host.actions.content.publish("posts", entryId);
    if (!published.success) throw new Error(published.error.message);
    await host.waitForDeferredTasks();

    const item = await host.inspect.kv.get<{
      status: string;
      networks: string[];
      title: string;
    }>(STORAGE_KEYS.socialQueueItem(`posts:${entryId}`));
    expect(item).toMatchObject({
      status: "queued",
      networks: ["bluesky"],
      title: "Hello social",
    });

    await host.fixtures.plugin.kv(STORAGE_KEYS.socialQueueItem(`posts:${entryId}`), {
      ...item,
      url: "https://example.com/posts/hello-social",
    });

    await host.transport.invokeHook("cron", { name: SYNDICATE_TASK });

    const delivered = await host.inspect.kv.get<{ status: string }>(
      STORAGE_KEYS.socialQueueItem(`posts:${entryId}`),
    );
    expect(delivered?.status).toBe("sent");
  });
});
