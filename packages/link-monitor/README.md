# Link Monitor

Link Monitor catalogs links in published content and reports broken links, internal redirects, and entries without incoming links. It also adds an SEO checklist to the EmDash editor. HTTP checks are limited to hosts in `allowedHosts`.

The checked-in example permits `example.com` and `other.test`. To provision a sandbox for your site, run `pnpm --filter @emdashjetpack/link-monitor provision-hosts docs.example.com assets.example.com` from the checkout. This updates the runtime list and manifest together. A `*.example.com` pattern also matches the base host. Validate and build the plugin after changing the list, then install the configured bundle. The allowlist is part of the sandbox permission declaration.

The report lists out-of-scope URLs separately. The checker sends requests only for allowed URLs. Published URLs are eligible for a recheck after 24 hours, with up to six checks per hourly run.

Include the publication hostname in the allowlist to check its relative content links over HTTP. The incoming-link report uses saved links between published entries and can run without an HTTP request.

For deployments that need to check any host found in published links, use [Link Monitor Unrestricted](../link-monitor-unrestricted/README.md). Choose one installation method for each plugin on a site.

## Install from npm

Run `npm install @emdashjetpack/link-monitor@0.6`. In your Astro config, import the default descriptor from `@emdashjetpack/link-monitor` and add it to the `sandboxed` array of your existing EmDash integration when the checked-in example hosts are enough for your site. In EmDash Registry, verify the version and declared host permissions before installing.

## Configure an npm installation

Install the add-on and the build tool:

```sh
npm install @emdashjetpack/link-monitor@0.6
npm install --save-dev esbuild
```

Create `src/link-monitor-hosts.mjs` with your allowed hostnames. Use lowercase hostnames without schemes or paths.

```js
export default ["docs.example.com", "*.assets.example.com"];
```

Create `src/link-monitor-entry.mjs` to supply the same list to the plugin:

```js
import { createAllowlistedLinkMonitor } from "@emdashjetpack/link-monitor/sandbox";
import allowedHosts from "./link-monitor-hosts.mjs";

export default createAllowlistedLinkMonitor(allowedHosts);
```

Build the entry before running or deploying Astro and after changing the list:

```sh
npx esbuild src/link-monitor-entry.mjs --bundle --platform=neutral --format=esm --outfile=.emdash/link-monitor.mjs
```

Import the descriptor in `astro.config.mjs` and use the generated entry and the same host list in the existing EmDash integration:

```js
import linkMonitor from "@emdashjetpack/link-monitor";
import allowedHosts from "./src/link-monitor-hosts.mjs";

emdash({
  // Keep your existing sandbox runner and other settings.
  sandboxed: [
    {
      ...linkMonitor,
      entrypoint: "./.emdash/link-monitor.mjs",
      allowedHosts,
    },
  ],
});
```

## Upgrade from 0.5

- `@emdashjetpack/link-monitor` 0.5 uses unrestricted outbound checks. To keep broad coverage after upgrading, switch to `@emdashjetpack/link-monitor-unrestricted` 0.6 and remove the original plugin from your configuration. The replacement has a new plugin ID and rebuilds its report from published content.
- The 0.5 allowlisted package is `@emdashjetpack/link-monitor-scoped`. Carry over your existing host list to `@emdashjetpack/link-monitor` 0.6 and switch your custom entry to `createAllowlistedLinkMonitor`. Replace any references to the old scoped runtime ID. The new plugin rebuilds its report from published content.
- If 0.6 is unavailable on your install channel, the earlier packages are `@emdashjetpack/link-monitor-scoped@0.5.1` for allowlisted checks and `@emdashjetpack/link-monitor@0.5.2` for unrestricted checks. [Scoped 0.5 setup](https://github.com/emdashJetpack/emdashjetpack/blob/1c95b992904284cefe00b99a4b3d211a1ab85720/packages/link-monitor-scoped/README.md)
