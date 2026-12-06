import { afterEach, describe, expect, it } from "vitest";

import {
	createPluginRuntimeTestHost,
	type PluginRuntimeTestHost,
} from "@emdash-cms/plugin-test";

import { STORAGE_KEYS } from "../../shared/src/index.ts";

let host: PluginRuntimeTestHost | undefined;

afterEach(async () => {
	await host?.dispose();
	host = undefined;
});

describe("double opt-in", () => {
	it("subscribes, sends confirm email, and confirms via token", async () => {
		host = await createPluginRuntimeTestHost();
		await host.actions.plugin.activate();

		const subscribed = await host.transport.invokeRoute("subscribe", {
			email: "reader@example.com",
			listId: "default",
		});
		expect(subscribed).toEqual({ ok: true, status: "pending" });

		const pending = await host.inspect.storage.list<{ email: string; status: string }>(
			"subscribers",
		);
		expect(pending).toHaveLength(1);
		expect(pending[0]?.data.status).toBe("pending");

		const messages = await host.inspect.email();
		expect(messages.length).toBeGreaterThanOrEqual(1);
		const text = String((messages[0] as { text?: string }).text ?? "");
		const match = text.match(/token=([a-f0-9]+)/);
		expect(match?.[1]).toBeTruthy();
		const token = match![1]!;

		const confirmed = await host.transport.invokeRoute(
			"confirm",
			{ token },
			{ method: "GET" },
		);
		expect(confirmed).toEqual({ ok: true, status: "confirmed" });

		const rows = await host.inspect.storage.list<{ status: string }>("subscribers");
		expect(rows[0]?.data.status).toBe("confirmed");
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

	it("sends a digest email to confirmed subscribers on publish", async () => {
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

		await host.transport.invokeRoute("subscribe", {
			email: "digest@example.com",
			listId: "default",
		});
		const messagesAfterSubscribe = await host.inspect.email();
		const confirmBody = String((messagesAfterSubscribe[0] as { text?: string }).text ?? "");
		const token = confirmBody.match(/token=([a-f0-9]+)/)?.[1];
		expect(token).toBeTruthy();
		await host.transport.invokeRoute("confirm", { token }, { method: "GET" });

		const created = await host.actions.content.create("posts", {
			data: { title: "Digest me" },
		});
		if (!created.success) throw new Error(created.error.message);
		const entryId = created.data.item.id;
		const published = await host.actions.content.publish("posts", entryId);
		if (!published.success) throw new Error(published.error.message);
		await host.waitForDeferredTasks();

		const messages = await host.inspect.email();
		const digest = messages.find(
			(message) =>
				String((message as { to?: string }).to ?? "") === "digest@example.com" &&
				String((message as { subject?: string }).subject ?? "").includes("Digest me"),
		);
		expect(digest).toBeTruthy();
	});
});