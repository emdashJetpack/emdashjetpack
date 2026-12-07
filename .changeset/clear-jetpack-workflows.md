---
"emdashjetpack": patch
"@emdashjetpack/ai": patch
"@emdashjetpack/astro": patch
"@emdashjetpack/memberships": patch
"@emdashjetpack/newsletter": patch
"@emdashjetpack/social": patch
---

- Show today's pageviews in Jetpack Admin, rebuild the Related Posts index when re-enabled, and link add-on setup to the registry.
- Replace retired and retiring translation model defaults, and check for an existing translation before sending a provider request.
- Keep the legacy Scoped Link Monitor ID available to Astro consumers during upgrades.
- Accept DashCommerce Core's subscription response and manage accepted statuses and session lifetime from Memberships Admin.
- Configure the Newsletter digest recipient limit and see when a job leaves subscribers out.
- Show why Social deliveries fail when the content is removed or stays without a public URL.
