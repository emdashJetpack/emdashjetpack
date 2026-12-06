const JETPACK_PLUGIN_ID = "emdashjetpack";

function pluginPublicBasePath(slug: string): string {
  return `/_emdash/api/plugins/${slug}`;
}

export interface JetpackRelatedItem {
  id: string;
  slug: string;
  title: string;
  score: number;
  url: string;
}

/** Server-side fetch of Core related-posts route (taxonomy-ranked). */
export async function fetchJetpackRelatedPosts(
  siteOrigin: string,
  contentId: string,
  collection = "posts",
): Promise<JetpackRelatedItem[]> {
  try {
    const endpoint = new URL(`${pluginPublicBasePath(JETPACK_PLUGIN_ID)}/related`, siteOrigin);
    endpoint.searchParams.set("collection", collection);
    endpoint.searchParams.set("id", contentId);
    const response = await fetch(endpoint, {
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return [];
    const payload = (await response.json()) as { success?: boolean; data?: { items?: unknown } };
    const items = payload?.data?.items;
    if (payload?.success !== true || !Array.isArray(items)) return [];
    return items.filter(
      (item): item is JetpackRelatedItem =>
        typeof item === "object" &&
        item !== null &&
        typeof (item as JetpackRelatedItem).url === "string" &&
        typeof (item as JetpackRelatedItem).title === "string",
    );
  } catch {
    return [];
  }
}
