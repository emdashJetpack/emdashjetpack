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

Shared, Astro, Create, and Starter stay private workspace packages.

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
