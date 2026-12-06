import { z } from "zod";

export const CoreModuleIdSchema = z.enum([
  "analytics",
  "related-posts",
  "link-monitor",
  "editorial-polish",
]);
export type CoreModuleId = z.infer<typeof CoreModuleIdSchema>;

export const CoreConfigSchema = z.object({
  modules: z.record(CoreModuleIdSchema, z.boolean()).default({
    analytics: true,
    "related-posts": true,
    "link-monitor": false,
    "editorial-polish": true,
  }),
  analytics: z
    .object({
      retentionDays: z.number().int().min(7).max(365).default(90),
      excludePaths: z.array(z.string()).default(["/_emdash"]),
    })
    .default({}),
  relatedPosts: z
    .object({
      maxResults: z.number().int().min(1).max(12).default(4),
      collections: z.array(z.string()).default(["posts"]),
    })
    .default({}),
});
export type CoreConfig = z.infer<typeof CoreConfigSchema>;

export const AnalyticsBeaconSchema = z.object({
  path: z.string().min(1).max(512),
  referrer: z.string().max(1024).optional(),
  utmSource: z.string().max(128).optional(),
  utmMedium: z.string().max(128).optional(),
  utmCampaign: z.string().max(128).optional(),
  contentId: z.string().max(128).optional(),
});
export type AnalyticsBeacon = z.infer<typeof AnalyticsBeaconSchema>;

export const LeadSubmissionSchema = z.object({
  email: z.string().email().max(254),
  name: z.string().min(1).max(120).optional(),
  source: z.string().max(128).default("website"),
  tags: z.array(z.string().max(48)).max(10).default([]),
  notes: z.string().max(2000).optional(),
  website_url: z.string().max(0).optional(),
});
export type LeadSubmission = z.infer<typeof LeadSubmissionSchema>;

export const ContactStageSchema = z.enum(["lead", "qualified", "customer", "churned"]);
export type ContactStage = z.infer<typeof ContactStageSchema>;

export const CrmContactRecordSchema = z.object({
  email: z.string().email(),
  name: z.string().optional(),
  stage: ContactStageSchema.default("lead"),
  tags: z.array(z.string()).default([]),
  source: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
  timeline: z
    .array(
      z.object({
        at: z.string(),
        type: z.enum(["created", "form_submit", "stage_change", "note", "newsletter_optin"]),
        summary: z.string(),
      }),
    )
    .default([]),
});
export type CrmContactRecord = z.infer<typeof CrmContactRecordSchema>;

export const NewsletterSubscribeSchema = z.object({
  email: z.string().email().max(254),
  listId: z.string().max(64).default("default"),
  website_url: z.string().max(0).optional(),
});
export type NewsletterSubscribe = z.infer<typeof NewsletterSubscribeSchema>;

export const SubscriberStatusSchema = z.enum(["pending", "confirmed", "unsubscribed"]);
export type SubscriberStatus = z.infer<typeof SubscriberStatusSchema>;

export const SubscriberRecordSchema = z.object({
  email: z.string().email(),
  listId: z.string(),
  status: SubscriberStatusSchema,
  confirmToken: z.string().optional(),
  unsubscribeToken: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
  confirmedAt: z.string().optional(),
});
export type SubscriberRecord = z.infer<typeof SubscriberRecordSchema>;

export const NewsletterConfigSchema = z.object({
  digest: z
    .object({
      enabled: z.boolean().default(false),
      collections: z.array(z.string()).default(["posts"]),
      listId: z.string().max(64).default("default"),
      maxRecipients: z.number().int().min(1).max(100).default(50),
    })
    .default({}),
});
export type NewsletterConfig = z.infer<typeof NewsletterConfigSchema>;

export const RelatedIndexEntrySchema = z.object({
  collection: z.string(),
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  termIds: z.array(z.string()).default([]),
  publishedAt: z.string().optional(),
});
export type RelatedIndexEntry = z.infer<typeof RelatedIndexEntrySchema>;
