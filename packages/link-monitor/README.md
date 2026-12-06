# Link Monitor

Link Monitor catalogs links in published content and reports broken links, internal redirects, and entries without incoming links. It also adds an SEO checklist to the EmDash editor. HTTP checks are limited to hosts in `allowedHosts`.

The checked-in example permits `example.com` and `other.test`. To provision a sandbox for your site, run `pnpm --filter @emdashjetpack/link-monitor provision-hosts docs.example.com assets.example.com` from the checkout. This updates the runtime list and manifest together. A `*.example.com` pattern also matches the base host. Validate and build the plugin after changing the list, then install the configured bundle. The allowlist is part of the sandbox permission declaration.

The report lists out-of-scope URLs separately. The checker sends requests only for allowed URLs. Published URLs are eligible for a recheck after 24 hours, with up to six checks per hourly run.

Include the publication hostname in the allowlist to check its relative content links over HTTP. The incoming-link report uses saved links between published entries and can run without an HTTP request.

For deployments that need to check any host found in published links, use [Link Monitor Unrestricted](../link-monitor-unrestricted/README.md). Choose one installation method for each plugin on a site.

## Install from npm

Run `npm install @emdashjetpack/link-monitor`. In your Astro config, import the default descriptor from `@emdashjetpack/link-monitor` and add it to the `sandboxed` array of your existing EmDash integration when the checked-in example hosts are enough for your site.

## Configure an npm installation

Install the add-on and the build tool:

```sh
npm install @emdashjetpack/link-monitor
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