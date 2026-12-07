# emdashjetpack

## 0.3.4

### Patch Changes

- [#46](https://github.com/emdashJetpack/emdashjetpack/pull/46) [`ef2ac3d`](https://github.com/emdashJetpack/emdashjetpack/commit/ef2ac3d2ddde7ae8555df429952a8d79cb42666a) Thanks [@alexasomba](https://github.com/alexasomba)! - - Show today's pageviews in Jetpack Admin, rebuild the Related Posts index when re-enabled, and link add-on setup to the registry.
  - Replace retired and retiring translation model defaults, and check for an existing translation before sending a provider request.
  - Keep the legacy Scoped Link Monitor ID available to Astro consumers during upgrades.
  - Accept DashCommerce Core's subscription response and manage accepted statuses and session lifetime from Memberships Admin.
  - Configure the Newsletter digest recipient limit and see when a job leaves subscribers out.
  - Show why Social deliveries fail when the content is removed or stays without a public URL.

## 0.3.3

### Patch Changes

- Set up Newsletter from EmDash Admin with a copyable signup form and a saved page path. Newsletter handles confirmation and unsubscribe through its public routes without the Astro companion. The existing Astro flow remains available, and the Jetpack Core setup guide explains the new path.

## 0.3.2

### Patch Changes

- Show the EmDash Jetpack brand icon in plugin registry listings.

## 0.3.1

### Patch Changes

- [#39](https://github.com/emdashJetpack/emdashjetpack/pull/39) [`4074bc3`](https://github.com/emdashJetpack/emdashjetpack/commit/4074bc3587300c5c27ae7248dcfe89db69063174) Thanks [@alexasomba](https://github.com/alexasomba)! - Show how to install and activate all seven public npm add-ons in Jetpack Setup, including the scoped Link Monitor sandbox configuration.

- [#38](https://github.com/emdashJetpack/emdashjetpack/pull/38) [`330afde`](https://github.com/emdashJetpack/emdashjetpack/commit/330afde8fb6be1a18b55e9b4e6a7861f2cbc2dae) Thanks [@alexasomba](https://github.com/alexasomba)! - Display add-on names in Jetpack Setup without Markdown asterisks.

## 0.3.0

### Minor Changes

- Add Jetpack Setup to Core with links and setup steps for optional add-ons. Publish Core as an installable sandboxed npm package as well as an EmDash registry plugin, and support site components and feature routes for both install paths through the Astro companion.

## 0.2.0

### Minor Changes

- [#33](https://github.com/emdashJetpack/emdashjetpack/pull/33) [`456e77d`](https://github.com/emdashJetpack/emdashjetpack/commit/456e77d972cb267750a6cb586176af6c19bc492e) Thanks [@alexasomba](https://github.com/alexasomba)! - Check links within published content, report internal redirects and entries without incoming links, and add a saved-entry SEO checklist. Jetpack Core suggests related destinations in the editor.

  Core and Link Monitor read saved revisions for editor checks. Core also reads collection routing, and both Link Monitor variants rebuild their incoming-link index.

## 0.1.1

### Patch Changes

- Make Jetpack work through the sandboxed Astro starter, preserve concurrent analytics counts, sync indexes with published content, and require explicit newsletter confirmation and unsubscribe submissions.
- Rank related posts by shared taxonomy terms in the starter and fall back to recent posts when the ranked list is empty.
- Strip query strings and fragments from analytics paths and prune daily totals outside the configured retention window.
