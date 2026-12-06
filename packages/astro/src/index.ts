/**
 * Site companion for EmDash Jetpack plugins.
 * Add Astro components under `src/components/` and import them from your theme.
 */
export * from "./plugin-paths.js";

/** Default DashCommerce plugin id when verifying subscription tokens. */
export const DASHCOMMERCE_PLUGIN_ID = "dashcommerce";

export { fetchJetpackRelatedPosts, type JetpackRelatedItem } from "./related-posts.js";
export { checkMemberAccess, SESSION_COOKIE } from "./membership-session.js";
