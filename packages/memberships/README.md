# EmDash Jetpack Memberships

Sandboxed plugin that verifies [DashCommerce](https://github.com/emdashCommerce/dashcommerce) subscription tokens for paywalls and member-only content.

## DashCommerce integration

Install `@dashcommerce/core` on the same EmDash site (default plugin id `dashcommerce`). DashCommerce emails and the subscription portal issue signed tokens. Jetpack calls the **public** DashCommerce route:

`GET /_emdash/api/plugins/dashcommerce/subscriptions/state?token=…`

at the EmDash site URL, using the request origin until a site URL is configured. It treats configured statuses (default `active`, `trialing`, `past_due`) as member access.

## Public routes

| Route         | Purpose                                                                |
| ------------- | ---------------------------------------------------------------------- |
| `verify`      | `GET ?token=`                                                          |
| `verify-json` | `POST` JSON `{ "token" }`                                              |
| `session`     | Exchange a valid token for a Jetpack member session token stored in KV |

Configure the DashCommerce plugin id under **Jetpack → Memberships** in admin when using a custom `dashcommerce({ id })` descriptor.

## Session lifecycle

Visit `/jetpack/membership?token=…&redirect=/jetpack` to exchange a valid subscription token and continue to a path on the same site. The exchange creates an HTTP-only, SameSite=Lax cookie, marked Secure on HTTPS. Its lifetime follows the session's remaining TTL. The exchange and the starter demo send `Cache-Control: private, no-store`. Set that header in the frontmatter of each page that renders `PaywallGate`, before Astro starts streaming the response.

Sessions last seven days by default and use the configured accepted status list. The site verifies the provider when exchanging a token. Existing sessions keep their original expiration and are evaluated against the current accepted status list. An inactive subscription, provider failure, or invalid response prevents a new session. Missing, inactive, and expired sessions see the access prompt. Expired records are removed on lookup.

## Reproduce the starter check

From the repository root, run `pnpm run build` and `pnpm run test:starter`. The smoke runner extracts a fresh starter outside the repository and installs it with a frozen lockfile. In that copy, a test-only Cloudflare sandbox runner returns one active subscription through the provider's HTTP boundary. The starter exercises the production Memberships routes, verifies a redirect with the member cookie, and checks that the same protected page shows the access prompt again after the session expires.

Set `JETPACK_SMOKE_BROWSER_SESSION` to an isolated agent-browser session name to repeat the anonymous and active-member navigation in a browser. This optional check requires the agent-browser CLI.
