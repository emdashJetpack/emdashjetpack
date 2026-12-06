# Scoped Link Monitor

The checked-in example allows `example.com` and `other.test`. To provision a sandbox for your site, run `pnpm --filter @emdashjetpack/link-monitor-scoped provision-hosts docs.example.com assets.example.com` from the checkout. The command updates the runtime list and the manifest together. A `*.example.com` pattern also matches the base host. Validate and build the plugin after changing the list, then install your configured bundle. The allowlist is part of the sandbox permission declaration.

The report lists out-of-scope URLs separately. The checker sends requests only for allowed URLs. Published URLs are eligible for a recheck after 24 hours, with up to six checks per hourly run.

Include the publication hostname in the allowlist to check its relative content links over HTTP. The incoming-link report uses saved links between published entries and can run without an HTTP request.

## Configure an npm installation

Install the add-on and the build tool:

```sh
npm install @emdashjetpack/link-monitor-scoped
npm install --save-dev esbuild
```

Create `src/link-monitor-hosts.mjs` with your allowed hostnames. Use lowercase hostnames without schemes or paths.

```js
export default ["docs.example.com", "*.assets.example.com"];
```

Create `src/link-monitor-entry.mjs` to supply the same list to the plugin:

```js
import { createScopedLinkMonitor } from "@emdashjetpack/link-monitor-scoped/sandbox";
import allowedHosts from "./link-monitor-hosts.mjs";

export default createScopedLinkMonitor(allowedHosts);
```

Build the entry before running or deploying Astro and after changing the list:

```sh
npx esbuild src/link-monitor-entry.mjs --bundle --platform=neutral --format=esm --outfile=.emdash/link-monitor-scoped.mjs
```

Import the descriptor in `astro.config.mjs` and use the generated entry and the same host list in the existing EmDash integration:

```js
import scopedLinkMonitor from "@emdashjetpack/link-monitor-scoped";
import allowedHosts from "./src/link-monitor-hosts.mjs";

emdash({
  // Keep your existing sandbox runner and other settings.
  sandboxed: [
    {
      ...scopedLinkMonitor,
      entrypoint: "./.emdash/link-monitor-scoped.mjs",
      allowedHosts,
    },
  ],
});
```
