# Changesets

Add a changeset to a PR that changes a publishable plugin. Select the affected packages, use a SemVer bump, and write a user-facing changelog entry.

```sh
pnpm changeset
pnpm exec changeset status
```

## Version packages

Use the optional Version Packages PR or run the version step locally:

```sh
pnpm run version-packages
pnpm run ci
pnpm run release:notes
```

Changesets consumes the release notes when it updates the versions and changelogs. Run `changeset status` before versioning. After versioning, `pnpm run validate:bundles` checks the exact versions in the registry build, and `release:notes` previews package-qualified tags and changelog entries. The [GitHub workflow](../.github/AUTOMATION.md#versioning-and-github-releases) records those releases after the version changes land.

Shared, Create, and Starter stay private workspace packages. Use a changeset for public npm changes to Core, the Astro companion, or a Jetpack add-on.

## npm publication

Use the [Stage npm release workflow](../.github/workflows/npm-publish.yml) for the exact package and stable GitHub release tag. The workflow checks out the tagged source, builds the npm archive, and records its checksum. Select **Stage** to send the archive to npm for maintainer review. Without **Stage**, the workflow builds a downloadable archive for inspection.

Configure a Trusted Publisher for each public package on npm:

| npm setting          | Value                                                                  |
| -------------------- | ---------------------------------------------------------------------- |
| Publisher            | GitHub Actions                                                         |
| Organization or user | `emdashJetpack`                                                        |
| Repository           | `emdashjetpack`                                                        |
| Workflow filename    | `npm-publish.yml`                                                      |
| Environment name     | `npm-publish`                                                          |
| Allowed actions      | Stage publish. Leave direct publish and dist-tag management unchecked. |

For a new name, stage its first verified archive with a maintainer npm account. npm creates a placeholder so you can configure its Trusted Publisher. npm requires a successful trusted publish within two days of creating a new connection. [Trusted publishing](https://docs.npmjs.com/trusted-publishers/) · [Staged publishing](https://docs.npmjs.com/staged-publishing/)

Review the archive in **Staged Packages** on npm and complete the approval. Check the exact public versions in a clean site. Run `pnpm test:starter --npm` before publication to install every public package archive in a clean starter, and use `--registry-core <version>` to check the Astro companion against a public Core release.

## Registry publication

From the plugin package directory, authenticate the manifest’s publisher and publish the exact version verified by CI:

```sh
pnpm exec emdash-plugin login your.handle
pnpm exec emdash-plugin whoami
pnpm exec emdash-plugin publish
```

From the repository root, check approval and public listing visibility for that exact version:

```sh
pnpm run release:registry -- emdashjetpack-newsletter --version 0.4.0 --watch
```

The verification command reads the publisher DID from the manifest. Each release version is immutable. Document any capability, host, or storage changes in the changeset so operators can review them before updating.
