# EmDash Jetpack starter (reference)

Copy the files in this package into a new [EmDash CMS](https://emdashcms.com) Astro site, or run from the monorepo root:

```sh
pnpm --filter create-emdashjetpack build
node packages/create/dist/index.js ./my-jetpack-site
```

Then rename `*.example.*` files as noted below.

## 1. Add plugin packages

From your site root (paths relative to this monorepo):

```sh
pnpm add file:../emdashjetpack/packages/core
pnpm add file:../emdashjetpack/packages/crm
pnpm add file:../emdashjetpack/packages/newsletter
pnpm add file:../emdashjetpack/packages/link-monitor
pnpm add file:../emdashjetpack/packages/astro
```

Use only the plugins you need. Each plugin ships a descriptor default export (`dist/index.mjs`) and a sandbox entry (`dist/plugin.mjs` via `package.json` `"./sandbox"`).

## 2. Register in `astro.config.mjs`

See `astro.config.example.mjs`. Import descriptors and pass them to `emdash({ plugins: [...] })` (or `sandboxed:` if your EmDash version documents that array for file-linked plugins).

During plugin development:

```sh
cd packages/core && pnpm run dev
```

## 3. Live collection boilerplate

Copy `src/live.config.example.ts` to your site as `src/live.config.ts` (unchanged from a normal EmDash site).

## 4. Theme components

```astro
---
import JetpackAnalytics from "@emdashjetpack/astro/components/JetpackAnalytics.astro";
import LeadCaptureForm from "@emdashjetpack/astro/components/LeadCaptureForm.astro";
import NewsletterForm from "@emdashjetpack/astro/components/NewsletterForm.astro";
---

<JetpackAnalytics />
<LeadCaptureForm source="footer" tags={["newsletter"]} />
<NewsletterForm listId="default" />
```

Components default to `/_emdash/plugins/<slug>/…` using manifest slugs from `@emdashjetpack/astro`.

## 5. Admin

Core Jetpack settings: enable modules at `/_emdash/admin` → Jetpack (`emdashjetpack` admin page on `/jetpack`).