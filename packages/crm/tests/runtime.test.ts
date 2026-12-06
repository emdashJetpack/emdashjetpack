import { afterEach, describe, expect, it } from "vite-plus/test";

import { createPluginRuntimeTestHost, type PluginRuntimeTestHost } from "@emdash-cms/plugin-test";

let host: PluginRuntimeTestHost | undefined;

afterEach(async () => {
  await host?.dispose();
  host = undefined;
});

describe("CRM storage", () => {
  it("persists a lead in declared plugin storage", async () => {
    host = await createPluginRuntimeTestHost();
    await host.actions.plugin.activate();

    const result = await host.actions.routes.request("leads", {
      headers: { Origin: "https://plugin.test" },
      body: {
        email: "lead@example.com",
        name: "Lead Example",
        source: "runtime-test",
        tags: ["beta"],
      },
    });
    expect(result.status).toBe(200);
    expect(await result.json()).toMatchObject({ success: true, data: { ok: true, created: true } });

    const contacts = await host.inspect.storage.list<{ email: string; stage: string }>("contacts");
    expect(contacts).toHaveLength(1);
    expect(contacts[0]?.data.email).toBe("lead@example.com");
    expect(contacts[0]?.data.stage).toBe("lead");

    const again = await host.actions.routes.request("leads", {
      headers: { Origin: "https://plugin.test" },
      body: {
        email: "lead@example.com",
        source: "runtime-test",
        tags: ["newsletter"],
      },
    });
    expect(await again.json()).toMatchObject({
      success: true,
      data: { ok: true, created: false, contactId: contacts[0]?.id },
    });
  });
});
