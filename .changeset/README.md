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

Shared, Create, and Starter stay private workspace packages. Use a changeset for public npm changes to Core or the Astro companion.

## npm publication

From the clean, verified release checkout, build and pack Core and Astro. Inspect the tarballs and run `pnpm test:starter --npm` to exercise both archives in a separate Astro site before publishing. The Core archive includes its built sandbox and descriptor, with EmDash declared as a peer. Publish Core first.

```sh
pnpm --filter emdashjetpack build
pnpm --filter emdashjetpack pack --pack-destination /path/to/releases
pnpm --filter @emdashjetpack/astro pack --pack-destination /path/to/releases
npm publish /path/to/releases/emdashjetpack-<version>.tgz --access public
npm publish /path/to/releases/emdashjetpack-astro-<version>.tgz --access public
```

Install the exact public versions in a clean site after publication. Verify the same Core version through EmDash Admin Registry for the combined release. Run `pnpm test:starter --npm --registry-core <version>` to check the companion against the exact public Core release.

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
