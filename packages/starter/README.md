# EmDash Jetpack starter

This site is the official [EmDash](https://emdashcms.com) **blog** template for **Cloudflare** (`pnpm create emdash@latest` → blog → Cloudflare), extended with sandboxed Jetpack Core, CRM, and Newsletter plugins.

Stack: Astro 7, D1 + R2, `@emdash-cms/cloudflare`, and `worker_loaders` for plugin isolates (requires a [Workers paid plan](https://developers.cloudflare.com/workers/platform/pricing/) for deployed sandboxes).

## Run in the monorepo

Use Node.js 22.23.4 or later and pnpm 12.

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

Either copy the generated directory or extract `dist/emdashjetpack-starter.tar.gz` on the destination machine. Run `pnpm install` and `pnpm dev` there. The archive includes a lockfile for `pnpm install --frozen-lockfile`. Dependencies outside Jetpack still resolve through pnpm. The portable starter includes the Astro companion and registers the vendored plugin descriptors under `sandboxed`.

For a registry-managed site, install the desired plugins from EmDash admin and use the Astro companion for the site-facing components and newsletter links. Use one installation method per plugin slug.

## Add Jetpack to an existing EmDash site

Match `astro.config.mjs` in this package:

1. `emdash({ database, storage, sandboxed: [...], sandboxRunner: "@emdash-cms/cloudflare/sandbox" })` for Cloudflare.
2. `jetpackNewsletterPages()` from `@emdashjetpack/astro/integration` when using Newsletter.
3. Enable `worker_loaders` in `wrangler.jsonc` when using sandboxed plugins.

Link Monitor is optional; add its descriptor to `sandboxed` and pick unrestricted or allowlist-scoped packages as needed.

When upgrading an existing site, re-enable Core (and Link Monitor if used) in EmDash admin so published content backfills into plugin indexes.
