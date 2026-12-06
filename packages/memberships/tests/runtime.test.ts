import { afterEach, describe, expect, it } from "vite-plus/test";

import { createPluginRuntimeTestHost, type PluginRuntimeTestHost } from "@emdash-cms/plugin-test";

let host: PluginRuntimeTestHost | undefined;

afterEach(async () => {
  await host?.dispose();
  host = undefined;
});

describe("DashCommerce verification", () => {
  it("marks an active DashCommerce subscription as active", async () => {
    host = await createPluginRuntimeTestHost();
    await host.actions.plugin.activate();

    const token = "sub-token-example-123456789012345678901234567890";
    const stateUrl = `https://plugin.test/_emdash/api/plugins/dashcommerce/subscriptions/state?token=${encodeURIComponent(token)}`;
    await host.http.respond(
      stateUrl,
      new Response(
        JSON.stringify({
          id: "sub_123",
          status: "active",
          currency: "usd",
          unitAmount: 1000,
          interval: "month",
          intervalCount: 1,
          currentPeriodEnd: 1_700_000_000,
          cancelAtPeriodEnd: false,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const result = await host.actions.routes.request("verify", {
      method: "GET",
      url: `https://plugin.test/_emdash/api/plugins/emdashjetpack-memberships/verify?token=${encodeURIComponent(token)}`,
    });
    expect(result.status).toBe(200);
    expect(await result.json()).toMatchObject({
      success: true,
      data: {
        ok: true,
        active: true,
        subscription: { id: "sub_123", status: "active" },
      },
    });
  });

  it("reports an active member session from session-check", async () => {
    host = await createPluginRuntimeTestHost();
    await host.actions.plugin.activate();

    const token = "sub-token-example-123456789012345678901234567890";
    const stateUrl = `https://plugin.test/_emdash/api/plugins/dashcommerce/subscriptions/state?token=${encodeURIComponent(token)}`;
    await host.http.respond(
      stateUrl,
      new Response(JSON.stringify({ id: "sub_456", status: "active" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const session = await host.actions.routes.request("session", {
      method: "POST",
      body: { token },
    });
    expect(session.status).toBe(200);
    const sessionBody = (await session.json()) as {
      success: boolean;
      data: { sessionToken: string };
    };
    expect(sessionBody.success).toBe(true);

    const check = await host.actions.routes.request("session-check", {
      method: "GET",
      url: `https://plugin.test/_emdash/api/plugins/emdashjetpack-memberships/session-check?sessionToken=${encodeURIComponent(sessionBody.data.sessionToken)}`,
    });
    expect(check.status).toBe(200);
    expect(await check.json()).toMatchObject({
      success: true,
      data: { ok: true, active: true, subscriptionId: "sub_456", status: "active" },
    });
  });
});
