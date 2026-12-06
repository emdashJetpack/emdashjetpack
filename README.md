# emdashjetpack

Monorepo for [EmDash CMS](https://emdashcms.com) growth plugins and site companions.

| Package | Role |
| -------- | ----- |
| `packages/core` (`emdashjetpack`) | Analytics beacon, related posts, core essentials |
| `packages/crm` (`emdashjetpack-crm`) | Lead capture + declared storage |
| `packages/link-monitor` (`emdashjetpack-link-monitor`) | Link catalog + scheduled checks (`network:request:unrestricted`) |
| `packages/link-monitor-scoped` (`emdashjetpack-link-monitor-scoped`) | Same behavior, HTTP limited to manifest `allowedHosts` |
| `packages/newsletter` (`emdashjetpack-newsletter`) | Double opt-in lists via host `email:send` (no ESP hosts in the manifest) |
| `packages/shared` | Zod contracts and KV key helpers |
| `packages/astro` | Astro components + plugin slug helpers |
| `packages/create` | `create-emdashjetpack` copies the starter reference into a directory |
| `packages/starter` | Reference `astro.config` + demo page to copy into a site |

## Develop

```sh
pnpm install
pnpm run validate
pnpm run typecheck
pnpm run test
pnpm run build
```

Plugin packages use `emdash-plugin validate` and `emdash-plugin build`. Tests run per plugin package in workerd via `@emdash-cms/plugin-test`.

Sandboxed plugin sources import shared code via **relative paths** (`../../shared/src/...`) so `emdash-plugin build` bundles Zod and helpers into `plugin.mjs` (workspace package names are not bundled automatically).

To try a plugin on a local EmDash site:

```sh
cd packages/core
pnpm run dev
```

Then in the site: `pnpm add file:../path/to/emdashjetpack/packages/core` and register the sandbox export in `emdash({ sandboxed: [...] })`.

## Publish

### Changesets (monorepo)

```sh
pnpm changeset          # describe plugin changes
pnpm version-packages   # bump package versions from changesets
pnpm run validate && pnpm run test && pnpm run build
```

GitHub Actions runs **CI** on pull requests. **changesets-version.yml** opens a version-bump PR when changesets land on `main`.

Generate the EmDash registry publish workflow once (requires `emdash-plugin login`):

```sh
cd packages/core
pnpm exec emdash-plugin release setup --trigger changesets --yes
```

Commit the generated `.github/workflows/emdash-release.yml` — it publishes plugins after version bumps.

### Manual publish

From a plugin package directory (`packages/core`, `packages/crm`, …):

```sh
cd packages/core
pnpm run login -- your.handle
pnpm run publish
```

Bump `version` when capabilities, `allowedHosts`, or `storage` change (Changesets does this when you use the workflow above).