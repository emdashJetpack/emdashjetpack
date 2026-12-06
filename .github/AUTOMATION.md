# GitHub automation

Push and pull request workflows are opt-in. Each workflow also supports **Run workflow** in GitHub Actions.

| Workflow             | Opt-in variable for automatic runs | Local command                              |
| -------------------- | ---------------------------------- | ------------------------------------------ |
| CI                   | `ENABLE_GITHUB_CI=true`            | `pnpm run ci`                              |
| Compatibility matrix | `ENABLE_GITHUB_CI=true`            | `pnpm run test:matrix`                     |
| Version packages     | `ENABLE_GITHUB_CI=true`            | `pnpm run version-packages`                |
| GitHub release notes | `ENABLE_GITHUB_RELEASES=true`      | `pnpm run release:notes` previews the plan |

Set variables under **Settings → Secrets and variables → Actions**. CI runs the manifest, typecheck, Workerd, bundle, build, and starter smoke gates. The compatibility workflow reads the [same profiles as the local runner](../compatibility/emdash-versions.json).

## Versioning and GitHub Releases

The version workflow opens a Version Packages PR. After the version changes land on `main`, GitHub release notes checks the registry bundles and records a release for each changed plugin and for the Astro companion. Tags include the plugin slug, for example `emdashjetpack-newsletter-v0.4.0`. Notes come from that package’s changelog. A retry skips existing releases and uses an existing tag only when it points to the matching package version.

A manual run on `main` checks current plugin and Astro companion versions with changelogs so it can recover a missed release. GitHub release notes record source versions. Follow the separate [npm publication](../.changeset/README.md#npm-publication) and [registry publication](../.changeset/README.md#registry-publication) steps for the packages being released.

## npm publishing environments

Use `npm-publish` for staged releases and `npm-direct-publish` for the direct publishing pilot. Both environments accept deployments from `main` only. The direct environment requires a release maintainer to review the deployment after the archive is built. With one maintainer, that person can both dispatch and approve the release. Each job gets OIDC permissions only in its own publishing environment.
