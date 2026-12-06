import type { PluginContext } from "emdash/plugin";

/** Load the same saved field values the editor displays, including a staged revision. */
export async function getSavedEditorEntry(
  ctx: PluginContext,
  collection: string,
  id: string,
): Promise<Awaited<ReturnType<NonNullable<PluginContext["content"]>["get"]>>> {
  const entry = await ctx.content?.get(collection, id);
  if (!entry?.draftRevisionId) return entry ?? null;
  const draft = await ctx.content?.getRevision?.(collection, id, entry.draftRevisionId);
  if (!draft) return entry;
  const fields = Object.entries(draft.data).filter(([key]) => !key.startsWith("_"));
  return { ...entry, data: { ...entry.data, ...Object.fromEntries(fields) } };
}
