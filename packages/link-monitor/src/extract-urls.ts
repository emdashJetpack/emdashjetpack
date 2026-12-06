const URL_PATTERN = /https?:\/\/[^\s"'<>]+/gi;

/** Extract unique http(s) URLs from arbitrary JSON-serializable content fields. */
export function extractUrlsFromUnknown(value: unknown): string[] {
  const seen = new Set<string>();
  const text = JSON.stringify(value);
  for (const match of text.matchAll(URL_PATTERN)) {
    const raw = match[0]?.replace(/[),.;]+$/, "");
    if (raw) seen.add(raw);
  }
  return [...seen];
}
