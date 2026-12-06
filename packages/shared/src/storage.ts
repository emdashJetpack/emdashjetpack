export const STORAGE_KEYS = {
  coreConfig: () => "cfg:core",
  analyticsDailyRollup: (date: string, pathHash: string) => `ana:rollup:${date}:${pathHash}`,
  relatedIndexEntry: (collection: string, id: string) => `rel:idx:${collection}:${id}`,
  relatedCorpusMeta: () => "rel:corpus_meta",
  newsletterConfig: () => "cfg:newsletter",
  membershipsConfig: () => "cfg:memberships",
  membershipSession: (token: string) => `mbr:session:${token}`,
  aiConfig: () => "cfg:ai",
  socialConfig: () => "cfg:social",
  socialQueueItem: (id: string) => `social:queue:${id}`,
} as const;
