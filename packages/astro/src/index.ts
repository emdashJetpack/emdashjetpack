/**
 * Site companion for EmDash Jetpack plugins.
 * Add Astro components under `src/components/` and import them from your theme.
 */
export const JETPACK_PLUGIN_ID = "emdashjetpack";
export const JETPACK_CRM_PLUGIN_ID = "emdashjetpack-crm";
export const JETPACK_LINK_MONITOR_PLUGIN_ID = "emdashjetpack-link-monitor";
export const JETPACK_LINK_MONITOR_SCOPED_PLUGIN_ID = "emdashjetpack-link-monitor-scoped";
export const JETPACK_NEWSLETTER_PLUGIN_ID = "emdashjetpack-newsletter";
export const JETPACK_MEMBERSHIPS_PLUGIN_ID = "emdashjetpack-memberships";
export const JETPACK_AI_PLUGIN_ID = "emdashjetpack-ai";
export const JETPACK_SOCIAL_PLUGIN_ID = "emdashjetpack-social";

/** Default DashCommerce plugin id when verifying subscription tokens. */
export const DASHCOMMERCE_PLUGIN_ID = "dashcommerce";

/** Public HTTP prefix for a plugin route namespace (matches `slug` in emdash-plugin.jsonc). */
export function pluginPublicBasePath(slug: string): string {
  return `/_emdash/api/plugins/${slug}`;
}

export { fetchJetpackRelatedPosts, type JetpackRelatedItem } from "./related-posts.js";
export { checkMemberAccess, SESSION_COOKIE } from "./membership-session.js";
