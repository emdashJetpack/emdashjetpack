# emdashjetpack

Monorepo for [EmDash CMS](https://emdashcms.com) growth plugins and site companions.

| Package                                                              | Role                                                                     |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `packages/core` (`emdashjetpack`)                                    | Analytics beacon, related posts, core essentials                         |
| `packages/crm` (`emdashjetpack-crm`)                                 | Lead capture + declared storage                                          |
| `packages/link-monitor` (`emdashjetpack-link-monitor`)               | Link catalog + scheduled checks (`network:request:unrestricted`)         |
| `packages/link-monitor-scoped` (`emdashjetpack-link-monitor-scoped`) | Same behavior, HTTP limited to manifest `allowedHosts`                   |
| `packages/newsletter` (`emdashjetpack-newsletter`)                   | Double opt-in lists via host `email:send` (no ESP hosts in the manifest) |
| `packages/memberships` (`emdashjetpack-memberships`)                 | DashCommerce subscription token verification for member access           |
| `packages/ai` (`emdashjetpack-ai`)                                   | Translation drafts (OpenAI, Anthropic, Workers AI, AI Gateway, Google)   |
| `packages/social` (`emdashjetpack-social`)                           | Post-publish social syndication queue                                    |
| `packages/shared`                                                    | Zod contracts and KV key helpers                                         |
| `packages/astro`                                                     | Astro components + plugin slug helpers                                   |
| `packages/create`                                                    | `create-emdashjetpack` creates a local Astro site                        |
| `packages/starter`                                                   | EmDash blog (Cloudflare) + sandboxed Jetpack demo                        |

## Develop

```sh
pnpm install
pnpm run ci
```

`pnpm run ci` validates manifests and registry bundles, runs typechecking and Workerd tests, builds the workspace, and smoke-tests a freshly generated starter.

**EmDash version matrix** (like [dashcommerce](https://github.com/emdashCommerce/dashcommerce)):

```sh
pnpm run test:matrix
```

GitHub workflows exist but are **off until** you set repo variable `ENABLE_GITHUB_CI=true` or run them manually — see [.github/README.md](.github/README.md).

Individual steps:

```sh
pnpm run validate
pnpm run typecheck
pnpm run test
pnpm run validate:bundles
pnpm run build
pnpm run test:starter
```

Plugin packages use `emdash-plugin validate` and `emdash-plugin build`. Tests run per plugin package in workerd via `@emdash-cms/plugin-test`.

Sandboxed plugin sources import shared code via **relative paths** (`../../shared/src/...`) so `emdash-plugin build` bundles Zod and helpers into `plugin.mjs` (workspace package names are not bundled automatically).

Run the [Cloudflare blog starter](packages/starter/README.md) from the workspace:

```sh
pnpm run build
pnpm --filter @emdashjetpack/starter dev
```

## Portable starter

After building the workspace, generate an independent site or an archive you can share:

```sh
node packages/create/dist/index.js --portable ../my-jetpack-site
pnpm run starter:pack
```

The archive at `dist/emdashjetpack-starter.tar.gz` contains the Astro companion and the built Core, CRM, and Newsletter packages. Extract it and run `pnpm install --frozen-lockfile` and `pnpm dev` from the site. See the [starter guide](packages/starter/README.md) for the linked and portable setup options.

## Release

Check pending changesets with `pnpm exec changeset status`. Use `pnpm run version-packages` to apply version and changelog updates, then run CI and preview package release notes with `pnpm run release:notes`.

The [release guide](.changeset/README.md) covers GitHub releases, manual EmDash registry publishing, and independent listing verification.
