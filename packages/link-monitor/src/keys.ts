export function entryLinksKey(collection: string, id: string): string {
  return `lnk:entry:${collection}:${id}`;
}

export const PENDING_URLS_KEY = "lnk:pending";

export function linkStatusKey(url: string): string {
  return `lnk:status:${url}`;
}
