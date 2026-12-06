export const ENTRY_LINKS_PREFIX = "lnk:entry:";
export const LINK_STATUS_PREFIX = "lnk:status:";

export function entryLinksKey(collection: string, id: string): string {
  return `${ENTRY_LINKS_PREFIX}${collection}:${id}`;
}

export function linkStatusKey(url: string): string {
  return `${LINK_STATUS_PREFIX}${url}`;
}
