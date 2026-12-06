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
});