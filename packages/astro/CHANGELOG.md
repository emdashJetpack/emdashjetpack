# @emdashjetpack/astro

## 0.2.1

### Patch Changes

- [#46](https://github.com/emdashJetpack/emdashjetpack/pull/46) [`ef2ac3d`](https://github.com/emdashJetpack/emdashjetpack/commit/ef2ac3d2ddde7ae8555df429952a8d79cb42666a) Thanks [@alexasomba](https://github.com/alexasomba)! - - Show today's pageviews in Jetpack Admin, rebuild the Related Posts index when re-enabled, and link add-on setup to the registry.
  - Replace retired and retiring translation model defaults, and check for an existing translation before sending a provider request.
  - Keep the legacy Scoped Link Monitor ID available to Astro consumers during upgrades.
  - Accept DashCommerce Core's subscription response and manage accepted statuses and session lifetime from Memberships Admin.
  - Configure the Newsletter digest recipient limit and see when a job leaves subscribers out.
  - Show why Social deliveries fail when the content is removed or stays without a public URL.

## 0.2.0

### Minor Changes

- Add Jetpack Setup to Core with links and setup steps for optional add-ons. Publish Core as an installable sandboxed npm package as well as an EmDash registry plugin, and support site components and feature routes for both install paths through the Astro companion.
