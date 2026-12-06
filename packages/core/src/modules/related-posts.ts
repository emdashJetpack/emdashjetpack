import {
	RelatedIndexEntrySchema,
	STORAGE_KEYS,
	type RelatedIndexEntry,
} from "../../../shared/src/index.ts";
import type { ContentStateChangeEvent, PluginContext } from "emdash/plugin";
import { pluginRoute } from "emdash/plugin";

import { loadCoreConfig } from "./config.js";

function contentString(content: Record<string, unknown>, key: string): string | undefined {
	const value = content[key];
	return typeof value === "string" ? value : undefined;
}

export async function indexPublishedEntry(
	ctx: PluginContext,
	event: ContentStateChangeEvent,
): Promise<void> {
	const config = await loadCoreConfig(ctx);
	if (!config.modules["related-posts"]) return;
	if (!config.relatedPosts.collections.includes(event.collection)) return;

	const id = contentString(event.content, "id");
	if (!id) return;

	const fieldData =
		typeof event.content.data === "object" &&
		event.content.data !== null &&
		!Array.isArray(event.content.data)
			? (event.content.data as Record<string, unknown>)
			: {};

	let termIds: string[] = [];
	if (ctx.taxonomies) {
		try {
			const terms = await ctx.taxonomies.getEntryTerms(event.collection, id);
			termIds = terms.map((t) => t.id);
		} catch {
			termIds = [];
		}
	}

	const entry: RelatedIndexEntry = {
		collection: event.collection,
		id,
		slug: contentString(event.content, "slug") ?? id,
		title: contentString(fieldData, "title") ?? contentString(event.content, "title") ?? "",
		termIds,
		publishedAt: contentString(event.content, "publishedAt"),
	};

	await ctx.kv.set(
		STORAGE_KEYS.relatedIndexEntry(event.collection, id),
		RelatedIndexEntrySchema.parse(entry),
	);
}

function scoreRelated(source: RelatedIndexEntry, candidate: RelatedIndexEntry): number {
	if (source.id === candidate.id && source.collection === candidate.collection) return -1;
	const sourceTerms = new Set(source.termIds);
	let overlap = 0;
	for (const id of candidate.termIds) {
		if (sourceTerms.has(id)) overlap += 1;
	}
	return overlap;
}

export const relatedRoute = pluginRoute({
	public: true,
	methods: ["GET"],
	request: { body: "none" },
	handler: async (routeCtx, ctx) => {
		const config = await loadCoreConfig(ctx);
		if (!config.modules["related-posts"]) {
			return { items: [] as Array<{ id: string; slug: string; title: string; score: number }> };
		}

		const query = routeCtx.input as { collection?: string; id?: string };
		const collection = typeof query.collection === "string" ? query.collection : "posts";
		const id = typeof query.id === "string" ? query.id : "";
		if (!id) {
			return { items: [] };
		}

		const rawSource = await ctx.kv.get<unknown>(
			STORAGE_KEYS.relatedIndexEntry(collection, id),
		);
		const sourceParsed = RelatedIndexEntrySchema.safeParse(rawSource);
		if (!sourceParsed.success) {
			return { items: [] };
		}
		const source = sourceParsed.data;

		const prefix = `rel:idx:${collection}:`;
		const listed = await ctx.kv.list(prefix);
		const scored: Array<{ id: string; slug: string; title: string; score: number }> = [];

		for (const row of listed) {
			const candidateParsed = RelatedIndexEntrySchema.safeParse(row.value);
			if (!candidateParsed.success) continue;
			const candidate = candidateParsed.data;
			const score = scoreRelated(source, candidate);
			if (score <= 0) continue;
			scored.push({
				id: candidate.id,
				slug: candidate.slug,
				title: candidate.title,
				score,
			});
		}

		scored.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
		return { items: scored.slice(0, config.relatedPosts.maxResults) };
	},
});