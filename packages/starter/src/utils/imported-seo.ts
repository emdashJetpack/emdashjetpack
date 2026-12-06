/** The WordPress exporter imports Rank Math SEO values as collection fields. */
export function importedSeoDefaults(data: object) {
  const title: unknown = Reflect.get(data, "seo_title");
  const description: unknown = Reflect.get(data, "seo_description");
  return {
    defaultTitle: typeof title === "string" ? title.trim() || undefined : undefined,
    defaultDescription:
      typeof description === "string" ? description.trim() || undefined : undefined,
  };
}
