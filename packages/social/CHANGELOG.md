# @emdashjetpack/social

## 0.1.3

### Patch Changes

- [#46](https://github.com/emdashJetpack/emdashjetpack/pull/46) [`ef2ac3d`](https://github.com/emdashJetpack/emdashjetpack/commit/ef2ac3d2ddde7ae8555df429952a8d79cb42666a) Thanks [@alexasomba](https://github.com/alexasomba)! - - Show today's pageviews in Jetpack Admin, rebuild the Related Posts index when re-enabled, and link add-on setup to the registry.
  - Replace retired and retiring translation model defaults, and check for an existing translation before sending a provider request.
  - Keep the legacy Scoped Link Monitor ID available to Astro consumers during upgrades.
  - Accept DashCommerce Core's subscription response and manage accepted statuses and session lifetime from Memberships Admin.
  - Configure the Newsletter digest recipient limit and see when a job leaves subscribers out.
  - Show why Social deliveries fail when the content is removed or stays without a public URL.

## 0.1.2

### Patch Changes

- Show the EmDash Jetpack brand icon in plugin registry listings.

## 0.1.1

### Patch Changes

- Make each add-on installable from npm as a config-managed EmDash sandbox plugin. The archives include the shared runtime code and install without private workspace packages.

## 0.1.0

- Send published posts to configured HTTPS webhooks with UTM links and idempotency keys.
- Track acknowledgements, bounded retries, and uncertain delivery outcomes independently for each destination.
