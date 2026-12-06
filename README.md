# EmDash Jetpack

Jetpack is a collection of sandboxed EmDash CMS plugins and Astro components for running a publication or content site. Add cookie-free analytics, capture leads, send newsletters, check broken links, or connect membership, translation, and social publishing workflows. Install the plugins your site needs.

[Quick start](#quick-start) · [Plugins](#plugins) · [Existing sites](#add-jetpack-to-an-existing-site) · [Get help](#get-help)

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

## Plugins

| Plugin                                              | What it does                                                                                                |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| [Core](packages/core)                               | Adds editor link suggestions, cookie-free pageviews, related posts, and Jetpack Setup.                      |
| [CRM](packages/crm)                                 | Captures form submissions as contacts and records follow-up context.                                        |
| [Newsletter](packages/newsletter)                   | Manages double opt-in subscriptions and queues optional publish digests through your site's email provider. |
| [Link Monitor](packages/link-monitor)               | Reports broken links, internal redirects, and entries with no incoming links. Adds an SEO checklist.        |
| [Scoped Link Monitor](packages/link-monitor-scoped) | Runs the same checks for hosts listed in the plugin manifest.                                               |
| [Memberships](packages/memberships/README.md)       | Validates DashCommerce subscription access for member-only content.                                         |
| [AI](packages/ai)                                   | Creates translation drafts with a configured model provider for editorial review.                           |
| [Social](packages/social)                           | Queues delivery to configured social destinations when content is published.                                |

The [Astro companion](packages/astro) supplies site-facing components and integrations for analytics, forms, related posts, and membership access.

## Add Jetpack to an existing site

Enable an EmDash sandbox runner. Find **EmDash Jetpack** in the public plugin registry, review its permissions, and install Core. Open **Jetpack** in EmDash Admin to use Jetpack Setup. The guide links to the add-on listings and explains what each add-on needs. [Core directory listing](https://plugins.emdashcms.com/plugins/@alexasomba.bsky.social/emdashjetpack)

If your site manages plugins in Astro config, install `emdashjetpack` from npm and register its descriptor under `sandboxed`. Choose one installation path per plugin on a site. Install `@emdashjetpack/astro` to add the analytics beacon, related posts, or an optional add-on’s components. [Core npm setup](packages/core/README.md#install-from-npm) · [Astro setup](packages/astro/README.md#setup)

For add-ons managed in Astro config, install the corresponding `@emdashjetpack/*` package and register its default descriptor under `sandboxed`. Scoped Link Monitor uses a site-specific host list and a custom sandbox entry. [Scoped setup](packages/link-monitor-scoped/README.md#configure-an-npm-installation)

Use the starter as a working example for sandbox registration, Astro components, and newsletter and membership pages. Configure an EmDash email provider for production newsletters. Deploying the Cloudflare sandbox requires a Workers paid plan and the Worker Loader binding. [Starter configuration](packages/starter/astro.config.mjs) · [EmDash email setup](https://docs.emdashcms.com/guides/email/) · [Sandbox setup](https://docs.emdashcms.com/deployment/plugin-sandbox/)

Review the permissions and hosts declared in each plugin manifest before installing it. For link checking, choose the scoped variant when checks can be limited to known hosts.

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
