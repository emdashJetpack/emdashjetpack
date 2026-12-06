# emdashjetpack

Monorepo for [EmDash CMS](https://emdashcms.com) growth plugins and site companions.

| Package | Role |
| -------- | ----- |
| `packages/core` (`emdashjetpack`) | Analytics beacon, related posts, core essentials |
| `packages/crm` (`emdashjetpack-crm`) | Lead capture + declared storage |
| `packages/link-monitor` (`emdashjetpack-link-monitor`) | Outbound link catalog on publish (HTTP checks = separate capability release) |
| `packages/shared` | Zod contracts and KV key helpers |
| `packages/astro` | Astro/site integration (stubs; components land here) |
| `packages/create` | CLI scaffolder (stub) |
| `packages/starter` | Starter site template (stub) |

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

Publish from each plugin package directory (`packages/core`, `packages/crm`), not the monorepo root:

```sh
cd packages/core
pnpm run login -- your.handle
pnpm run publish
```

Bump `version` in the package `package.json` when capabilities, `allowedHosts`, or `storage` change.