import { afterEach, describe, expect, it } from "vitest";

import {
	createPluginRuntimeTestHost,
	type PluginRuntimeTestHost,
} from "@emdash-cms/plugin-test";

let host: PluginRuntimeTestHost | undefined;

afterEach(async () => {
	await host?.dispose();
	host = undefined;
});

describe("CRM storage", () => {
	it("persists a lead in declared plugin storage", async () => {
		host = await createPluginRuntimeTestHost();
		await host.actions.plugin.activate();

		const result = await host.transport.invokeRoute("leads", {
			email: "lead@example.com",
			name: "Lead Example",
			source: "runtime-test",
			tags: ["beta"],
		});
		expect(result).toMatchObject({ ok: true, created: true });

		const contacts = await host.inspect.storage.list<{ email: string; stage: string }>(
			"contacts",
		);
		expect(contacts).toHaveLength(1);
		expect(contacts[0]?.data.email).toBe("lead@example.com");
		expect(contacts[0]?.data.stage).toBe("lead");

		const again = await host.transport.invokeRoute("leads", {
			email: "lead@example.com",
			source: "runtime-test",
			tags: ["newsletter"],
		});
		expect(again).toMatchObject({ ok: true, created: false });
		expect(contacts[0]?.id).toBe((again as { contactId: string }).contactId);
	});
});