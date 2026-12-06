import {
  blocks,
  elements,
  type Block,
  type ContentEditorPanelInteraction,
} from "@emdash-cms/blocks/server";
import { pluginRoute } from "emdash/plugin";

import { extractContentLinks } from "../../../shared/src/content-links.ts";
import { getEditorPageUrl, getSavedEditorEntry } from "../../../shared/src/editor-entry.ts";
import { getIndexedLink } from "../link-index.js";

const DESCRIPTION_PAGE_SIZE = 20;
const LINK_PAGE_SIZE = 10;

function textField(value: unknown): string | undefined {
  return typeof value === "string" ? value.trim() || undefined : undefined;
}

function description(entry: {
  data: Record<string, unknown>;
  seo?: { description: string | null };
}): string | undefined {
  return (
    textField(entry.seo?.description) ??
    textField(entry.data.seo_description) ??
    textField(entry.data.excerpt)
  );
}

function imageAltFindings(data: Record<string, unknown>): string[] {
  const findings: string[] = [];
  for (const [field, value] of Object.entries(data)) {
    if (!Array.isArray(value)) continue;
    for (const [index, block] of value.entries()) {
      if (block?._type === "image" && typeof block.alt !== "string") {
        findings.push(`Review alt text for the image at block ${index + 1} in ${field}.`);
      }
    }
  }
  return findings;
}

export const seoChecklist = pluginRoute({
  methods: ["POST"],
  request: { body: "json" },
  handler: async ({ ui, input }, ctx) => {
    const identity = ui?.entry;
    const content = ctx.content;
    if (!identity || !content) return { blocks: [] };
    const entry = await getSavedEditorEntry(ctx, identity.collection, identity.id);
    if (!entry) return { blocks: [] };

    const interaction = input as ContentEditorPanelInteraction;
    const value =
      interaction?.type === "block_action"
        ? (interaction.value as { cursor?: unknown; version?: unknown; offset?: unknown } | null)
        : null;
    const sameVersion = value?.version === entry.version;
    const cursor = sameVersion && typeof value?.cursor === "string" ? value.cursor : undefined;
    const offset =
      sameVersion && typeof value?.offset === "number" && Number.isSafeInteger(value.offset)
        ? Math.max(0, value.offset)
        : 0;
    const response: Block[] = [
      blocks.context(
        entry.version === undefined
          ? "Checks apply to the last saved entry."
          : `Checks apply to saved version ${entry.version}.`,
      ),
    ];
    const effectiveDescription = description(entry);
    if (!effectiveDescription) {
      response.push(blocks.section("Add a description in the SEO panel or write an excerpt."));
    } else {
      const page = await content.list(identity.collection, {
        where: { status: "published" },
        limit: DESCRIPTION_PAGE_SIZE,
        ...(cursor ? { cursor } : {}),
      });
      const normalized = effectiveDescription.replace(/\s+/g, " ").toLowerCase();
      const duplicates = page.items.filter(
        (other) =>
          other.id !== entry.id &&
          description(other)?.replace(/\s+/g, " ").toLowerCase() === normalized,
      );
      for (const other of duplicates) {
        response.push(
          blocks.section("This description also appears on a published entry.", {
            accessory: elements.link(
              (textField(other.data.title) ?? other.slug ?? "View entry").slice(0, 120),
              {
                kind: "content",
                collection: identity.collection,
                id: other.id,
              },
            ),
          }),
        );
      }
      if (duplicates.length === 0)
        response.push(
          blocks.context(
            "No duplicate descriptions in this page of published entries from the same collection.",
          ),
        );
      if (page.cursor) {
        response.push(
          blocks.actions([
            elements.button("more-descriptions", "Check more descriptions", {
              value: { cursor: page.cursor, offset, version: entry.version },
            }),
          ]),
        );
      }
    }

    const alt = imageAltFindings(entry.data);
    for (const finding of alt.slice(0, 5)) response.push(blocks.section(finding.slice(0, 1800)));
    if (alt.length > 5)
      response.push(blocks.context(`Plus ${alt.length - 5} more images to review.`));

    const pageUrl = await getEditorPageUrl(ctx, identity.collection, entry);
    const { urls, hasUnresolvedPageLinks } = extractContentLinks(
      entry.data,
      pageUrl ?? ctx.site.url,
      Boolean(pageUrl),
    );
    for (const url of urls.slice(offset, offset + LINK_PAGE_SIZE)) {
      const result = (await getIndexedLink(ctx, url))?.result;
      if (result && !result.ok && result.statusCode >= 400) {
        response.push(
          blocks.section(`Review this link (HTTP ${result.statusCode}): ${url}`.slice(0, 1800)),
        );
      }
    }
    response.push(blocks.context("Link findings use existing Link Monitor checks."));
    if (hasUnresolvedPageLinks)
      response.push(
        blocks.context("Page-relative links are checked once this entry has a public URL."),
      );
    const linkControls = [];
    if (offset > 0) {
      linkControls.push(
        elements.button("page-links", "Previous links", {
          value: { cursor, offset: Math.max(0, offset - LINK_PAGE_SIZE), version: entry.version },
        }),
      );
    }
    if (offset + LINK_PAGE_SIZE < urls.length) {
      linkControls.push(
        elements.button("page-links", "Next links", {
          value: { cursor, offset: offset + LINK_PAGE_SIZE, version: entry.version },
        }),
      );
    }
    if (linkControls.length) response.push(blocks.actions(linkControls));
    return { blocks: response };
  },
});
