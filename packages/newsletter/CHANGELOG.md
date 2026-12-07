# @emdashjetpack/newsletter

## 0.6.1

### Patch Changes

- [#46](https://github.com/emdashJetpack/emdashjetpack/pull/46) [`ef2ac3d`](https://github.com/emdashJetpack/emdashjetpack/commit/ef2ac3d2ddde7ae8555df429952a8d79cb42666a) Thanks [@alexasomba](https://github.com/alexasomba)! - - Show today's pageviews in Jetpack Admin, rebuild the Related Posts index when re-enabled, and link add-on setup to the registry.
  - Replace retired and retiring translation model defaults, and check for an existing translation before sending a provider request.
  - Keep the legacy Scoped Link Monitor ID available to Astro consumers during upgrades.
  - Accept DashCommerce Core's subscription response and manage accepted statuses and session lifetime from Memberships Admin.
  - Configure the Newsletter digest recipient limit and see when a job leaves subscribers out.
  - Show why Social deliveries fail when the content is removed or stays without a public URL.

## 0.6.0

### Minor Changes

- Set up Newsletter from EmDash Admin with a copyable signup form and a saved page path. Newsletter handles confirmation and unsubscribe through its public routes without the Astro companion. The existing Astro flow remains available, and the Jetpack Core setup guide explains the new path.

## 0.5.2

### Patch Changes

- [#43](https://github.com/emdashJetpack/emdashjetpack/pull/43) [`01ac14a`](https://github.com/emdashJetpack/emdashjetpack/commit/01ac14a8dcd169aa7f14a660e8e084907d9167fc) Thanks [@alexasomba](https://github.com/alexasomba)! - Explain Newsletter setup, subscriber storage, and test delivery in the package guide and registry profile.

- [#41](https://github.com/emdashJetpack/emdashjetpack/pull/41) [`24e3042`](https://github.com/emdashJetpack/emdashjetpack/commit/24e304271157351eff5c5b40033c94b0891e5b2d) Thanks [@alexasomba](https://github.com/alexasomba)! - Show the EmDash Jetpack brand icon in plugin registry listings.

## 0.5.1

### Patch Changes

- Make each add-on installable from npm as a config-managed EmDash sandbox plugin. The archives include the shared runtime code and install without private workspace packages.

## 0.5.0

### Minor Changes

- Queue publish digests for scheduled delivery with bounded retries and show recent outcomes in admin. Keep each subscriber on their original list and require confirmation after re-subscribing.

## 0.4.0

### Minor Changes

- Make Jetpack work through the sandboxed Astro starter, preserve concurrent analytics counts, sync indexes with published content, and require explicit newsletter confirmation and unsubscribe submissions.
