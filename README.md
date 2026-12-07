<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="packages/starter/public/brand/logo-dark.svg">
    <img src="packages/starter/public/brand/logo-light.svg" alt="EmDash Jetpack" width="360">
  </picture>
</h1>

**Modular tools for site owners**

Jetpack is a collection of sandboxed EmDash CMS plugins and Astro components. Capture leads with CRM, send newsletters, and connect DashCommerce subscriptions to member-only content. Add cookie-free analytics, broken-link checks, translation, and social publishing as your site needs them.

[Project website](https://emdashjetpack.gittech.workers.dev) · [Quick start](#quick-start) · [Plugins](#plugins) · [Existing sites](#add-jetpack-to-an-existing-site) · [Install add-ons from npm](#install-add-ons-from-npm) · [Get help](#get-help) · [Brand assets](branding/)

## Quick start

The Cloudflare blog starter runs locally with D1, R2, and Worker Loader bindings. Use Node.js 22.23.4 or later and the pnpm version pinned in [package.json](package.json).

```sh
git clone https://github.com/emdashJetpack/emdashjetpack.git
cd emdashjetpack
pnpm install --frozen-lockfile
pnpm run build
pnpm --filter @emdashjetpack/starter dev
```

1. Complete first-time setup in [EmDash admin](http://localhost:4321/_emdash/admin).
2. Open the [Jetpack demo](http://localhost:4321/jetpack) to try lead capture and newsletter signup.
3. Follow the confirmation link printed in the local server log. Visiting the link opens a confirmation page, where you can confirm the subscription.

The starter includes Core, CRM, Newsletter, Memberships, AI, and Social. Configure the relevant services to use Memberships, AI, and Social. Add Link Monitor if you need it. [Starter setup and deployment](packages/starter/README.md)

For a live Memberships setup, check the subscription provider’s EmDash version range. DashCommerce Core 0.5.0 supports a patched EmDash 1.6 host. The EmDash 1.7 starter smoke test uses a fixture for the DashCommerce subscription response. [Memberships setup](packages/memberships/README.md)

## Plugins

| Plugin                                                          | What it does                                                                                                |
| --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| [Core](packages/core)                                           | Adds editor link suggestions, cookie-free pageviews, related posts, and Jetpack Setup.                      |
| [CRM](packages/crm)                                             | Captures form submissions as contacts and records tags, notes, and submission history.                      |
| [Newsletter](packages/newsletter)                               | Manages double opt-in subscriptions and queues optional publish digests through your site's email provider. |
| [Link Monitor](packages/link-monitor)                           | Default allowlist-based checks for broken links, internal redirects, and entries with no incoming links.    |
| [Link Monitor Unrestricted](packages/link-monitor-unrestricted) | Runs the same checks across external hosts when a fixed allowlist is impractical.                           |
| [Memberships](packages/memberships/README.md)                   | Validates DashCommerce subscription access for member-only content.                                         |
| [AI](packages/ai)                                               | Creates translation drafts with a configured model provider for editorial review.                           |
| [Social](packages/social)                                       | Queues delivery to configured social destinations when content is published.                                |

The [Astro companion](packages/astro) supplies site-facing components and integrations for analytics, forms, related posts, and membership access.

## Add Jetpack to an existing site

Enable an EmDash sandbox runner. Find **EmDash Jetpack** in the public plugin registry, review its permissions, and install Core. Open **Jetpack** in EmDash Admin to use Jetpack Setup. The guide includes npm install commands and links to the EmDash Registry. [Core directory listing](https://plugins.emdashcms.com/plugins/@alexasomba.bsky.social/emdashjetpack)

For a config-managed installation, run `npm install emdashjetpack` and add Core's descriptor to `sandboxed` in Astro config. [Core npm setup](packages/core/README.md#install-from-npm)

### Install add-ons from npm

1. Enable a sandbox runner for your site and choose the add-ons you need. Use one installation method per add-on and choose one Link Monitor variant. [EmDash sandbox setup](https://docs.emdashcms.com/deployment/plugin-sandbox/)
2. Run the install command in your Astro project. Import each selected package's default descriptor in `astro.config.mjs` and append it to `sandboxed` in your existing EmDash integration. Link Monitor uses the custom entry listed below when you need site-specific allowed hosts.
3. Restart the dev server or rebuild and redeploy. Check that the add-on is active in **Plugins** in EmDash Admin, then follow its setup step.

For example, to register CRM:

```js
import jetpackCrm from "@emdashjetpack/crm";

emdash({
  // Keep your existing EmDash settings and sandbox runner.
  sandboxed: [jetpackCrm], // Keep any other descriptors you already use.
});
```

| Add-on                    | Install                                                    | Activate and verify                                                                                                                                                                                                                                                                                      |
| ------------------------- | ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CRM                       | `npm install @emdashjetpack/crm`                           | Add `LeadCaptureForm.astro` from the Astro companion to a page and submit a test lead.                                                                                                                                                                                                                   |
| Newsletter                | `npm install @emdashjetpack/newsletter`                    | Configure EmDash email. Copy the signup form from Newsletter admin into a public page template and save the page path. Test signup, confirmation, and unsubscribe. [Newsletter setup](packages/newsletter#setup)                                                                                         |
| Link Monitor              | `npm install @emdashjetpack/link-monitor@0.6`              | Set the allowed hosts and build the sandbox entry. Register the descriptor with the generated `entrypoint` and the same `allowedHosts`. Include your site's hostname to check relative links. [Allowlist setup and upgrade paths](packages/link-monitor/README.md)                                       |
| Link Monitor Unrestricted | `npm install @emdashjetpack/link-monitor-unrestricted@0.6` | Review its unrestricted outbound network permission. Publish a post with links, then open **Link Monitor** to review the results after the scheduled checks run.                                                                                                                                         |
| Memberships               | `npm install @emdashjetpack/memberships`                   | Set up a compatible DashCommerce subscription provider on the same site, register `@emdashjetpack/astro/integration-membership` in Astro's `integrations` array, and wrap protected content with `PaywallGate.astro`. Test with a subscription token. [Membership setup](packages/memberships/README.md) |
| AI                        | `npm install @emdashjetpack/ai`                            | In **Editorial AI**, enable translation and select a provider and configured target locale. Set provider credentials in the plugin's secret settings, then use **Create translated draft** on a saved post or page. [Provider settings](packages/ai/README.md)                                           |
| Social                    | `npm install @emdashjetpack/social`                        | In **Social**, enable delivery and add a named HTTPS webhook destination. Publish a test post and confirm delivery under **Recent deliveries** after the scheduler runs.                                                                                                                                 |

The Link Monitor commands require the 0.6 release series. If either version is unavailable on npm, use the documented 0.5 alternatives or build the desired variant from this checkout. [Link Monitor upgrade paths](packages/link-monitor/README.md#upgrade-from-05)

Link checks, optional newsletter digests, and Social delivery rely on EmDash scheduled tasks. On Cloudflare Workers, configure a Cron Trigger if your site doesn’t have one. [Scheduled tasks on Cloudflare](https://docs.emdashcms.com/deployment/cloudflare/#configure-bindings)

Install the site-facing components with `npm install @emdashjetpack/astro`. The Astro guide shows the component import paths and where to register its optional integrations. [Astro setup](packages/astro/README.md#setup) · [Starter configuration](packages/starter/astro.config.mjs)

## Create a standalone starter

After building the workspace, generate a site with the built Jetpack plugins bundled in `vendor/`. Choose an empty directory outside the monorepo.

```sh
node packages/create/dist/index.js --portable ../my-jetpack-site
cd ../my-jetpack-site
pnpm install
pnpm dev
```

For a shareable archive with a lockfile, run `pnpm run starter:pack` from the monorepo. It creates `dist/emdashjetpack-starter.tar.gz`. [Portable starter guide](packages/starter/README.md#portable-copy)

## Contribute

Build the workspace using the quick-start commands, then run the local verification gate.

```sh
pnpm run ci
pnpm run test:matrix
```

CI validates manifests and registry bundles, checks types, runs Workerd tests, builds the packages, and exercises analytics, lead capture, and newsletter confirmation through the starter's HTTP routes. The compatibility matrix targets EmDash 1.6 and 1.7. The starter runs on 1.7. [Pinned compatibility profiles](compatibility/emdash-versions.json) · [GitHub automation](.github/AUTOMATION.md)

Include a Changeset when a contribution changes a publishable plugin. GitHub releases, npm publication, and EmDash registry publication have separate verification steps. [Versioning and release guide](.changeset/README.md)

## Get help

Use the GitHub issue chooser for bug reports, feature proposals, integration requests, and setup questions. [Open the issue chooser](https://github.com/emdashJetpack/emdashjetpack/issues/new/choose)

Send suspected vulnerabilities through GitHub's private reporting form. [Report a vulnerability privately](https://github.com/emdashJetpack/emdashjetpack/security/advisories/new)

## License

[MIT](LICENSE)
