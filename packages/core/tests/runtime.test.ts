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

		const indexed = await host.inspect.kv.get(
			STORAGE_KEYS.relatedIndexEntry("posts", entryId),
		);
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

		const related = await host.transport.invokeRoute(
			"related",
			{ collection: "posts", id: postA },
			{ method: "GET" },
		);
		const items = (related as { items: Array<{ id: string; score: number }> }).items;
		expect(items.some((item) => item.id === postB && item.score >= 1)).toBe(true);
	});

	it("renders the Jetpack admin settings page", async () => {
		host = await createPluginRuntimeTestHost();
		await host.actions.plugin.activate();

		const page = await host.admin.loadPage("/jetpack");
		expect(page.blocks.some((block) => block.type === "header")).toBe(true);
		expect(page.blocks.some((block) => block.type === "form")).toBe(true);
	});
});