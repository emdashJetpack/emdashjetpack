# EmDash Jetpack Memberships

Sandboxed plugin that verifies [DashCommerce](https://github.com/emdashCommerce/dashcommerce) subscription tokens for paywalls and member-only content.

## DashCommerce integration

Install `@dashcommerce/core` on the same EmDash site (default plugin id `dashcommerce`). DashCommerce emails and the subscription portal issue signed tokens. Jetpack calls the **public** DashCommerce route:

`GET /_emdash/api/plugins/dashcommerce/subscriptions/state?token=…`

and treats configured statuses (default `active`, `trialing`, `past_due`) as member access.

## Public routes

| Route         | Purpose                                                                |
| ------------- | ---------------------------------------------------------------------- |
| `verify`      | `GET ?token=`                                                          |
| `verify-json` | `POST` JSON `{ "token" }`                                              |
| `session`     | Exchange a valid token for a Jetpack member session token stored in KV |

Configure the DashCommerce plugin id under **Jetpack → Memberships** in admin when using a custom `dashcommerce({ id })` descriptor.
