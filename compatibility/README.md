# EmDash compatibility checks

The plugin suites run through Workerd on the versions in [emdash-versions.json](emdash-versions.json). Each profile pins EmDash, the plugin CLI, the runtime test host, and Block Kit. GitHub Actions reads the same profile file.

```sh
pnpm run test:matrix
pnpm run test:matrix -- emdash-1.6
pnpm run test:matrix -- 1.7.0
```

The runner snapshots the working-tree source, including unstaged edits and unignored new files, then installs and tests each profile in a separate temporary directory. It verifies the versions resolved on disk before running tests. The source checkout’s lockfile, manifests, and installed dependencies stay available for concurrent work.

Add a profile after its sandbox suites pass. Update the documented support range alongside the tested profiles. The [Cloudflare starter](../packages/starter/README.md) tracks the workspace’s development toolchain and has its own smoke test.
