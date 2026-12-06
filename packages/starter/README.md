# EmDash Jetpack starter

This starter extends the EmDash Cloudflare blog template with six sandboxed Jetpack plugins. It includes Core, CRM, Newsletter, Memberships, AI, and Social.

Stack: Astro 7, D1 + R2, `@emdash-cms/cloudflare`, and `worker_loaders` for plugin isolates (requires a [Workers paid plan](https://developers.cloudflare.com/workers/platform/pricing/) for deployed sandboxes).

## Run in the monorepo

Use Node.js 22.23.4 or later and the pnpm version pinned in the root `package.json`.

```sh
pnpm install
pnpm run build
pnpm --filter @emdashjetpack/starter dev
```

Open [the blog](http://localhost:4321). Finish first-time setup at [EmDash admin](http://localhost:4321/_emdash/admin). Setup applies `seed/seed.json` (blog content plus a **Jetpack** nav link).

| Feature                | Where                                                                                 |
| ---------------------- | ------------------------------------------------------------------------------------- |
| Analytics beacon       | All public pages (`JetpackAnalytics` in `Base.astro`)                                 |
| Related posts          | Single post footer (Jetpack Core; falls back to recent posts when the index is empty) |
| CRM + newsletter       | [/jetpack](http://localhost:4321/jetpack)                                             |
| Newsletter email links | `/jetpack/newsletter` → `POST .../emdashjetpack-newsletter/subscription-action`       |

With EmDash's development console email provider, confirmation mail is logged in the terminal.

### Deploy

Create D1/R2 resources to match `wrangler.jsonc`, then:

```sh
pnpm --filter @emdashjetpack/starter deploy
```

Configure an [EmDash email provider](https://docs.emdashcms.com/guides/email/) for production newsletter mail.

## Create a separate local site

From the monorepo root, build the workspace, then scaffold into an **empty** directory **outside** the workspace:

```sh
pnpm run build
node packages/create/dist/index.js ../my-jetpack-site
cd ../my-jetpack-site
pnpm install
pnpm dev
```

The generated site links to built plugin bundles in this checkout and vendors `@emdashjetpack/astro`. Keep the checkout available and rebuild plugins after local changes.

### Portable copy

Use `--portable` to include the built plugins as versioned packages within the generated site:

```sh
pnpm run build
node packages/create/dist/index.js --portable ../my-jetpack-site
pnpm run starter:pack
```

Either copy the generated directory or extract `dist/emdashjetpack-starter.tar.gz` on the destination machine. Run `pnpm install` and `pnpm dev` there. The archive includes a lockfile for `pnpm install --frozen-lockfile`. Dependencies outside Jetpack still resolve through pnpm. The portable starter includes the Astro companion and registers the six bundled plugins under `sandboxed`.

For a registry-managed site, install the desired plugins from EmDash admin and use the Astro companion for the site-facing components and newsletter links. Use one installation method per plugin slug.

## Add Jetpack to an existing EmDash site

Match `astro.config.mjs` in this package:

1. `emdash({ database, storage, sandboxed: [...], sandboxRunner: "@emdash-cms/cloudflare/sandbox" })` for Cloudflare.
2. `jetpackNewsletterPages()` from `@emdashjetpack/astro/integration` when using Newsletter.
3. Enable `worker_loaders` in `wrangler.jsonc` when using sandboxed plugins.

Link Monitor is optional; add its descriptor to `sandboxed` and pick unrestricted or allowlist-scoped packages as needed.

When upgrading an existing site, re-enable Core (and Link Monitor if used) in EmDash admin so published content backfills into plugin indexes.

## Check SEO after importing from WordPress

Use the [EmDash Exporter](https://docs.emdashcms.com/migration/from-wordpress/#connect-the-emdash-exporter) with the SEO import fields enabled. The starter uses the imported Rank Math SEO title and description as defaults for posts and pages. Values you set in EmDash’s SEO panel take precedence. The exporter copies saved text, including Rank Math variables such as `%title%`. Replace variable-based values with the intended text in the EmDash SEO panel before cutover.

Before switching traffic to the starter:

1. Check the site URL in EmDash settings and compare the old and new public URLs for important posts and pages.
2. Add permanent redirects in EmDash for old paths that moved. Open each old URL and confirm it reaches the intended entry with a single redirect.
3. Inspect the destination’s page source and confirm its title, description and canonical URL. Check that the sitemap lists the intended public URLs.

The [EmDash SEO guide](https://docs.emdashcms.com/guides/seo/#redirects-and-the-404-log) describes how redirect rules and the 404 log work.
