# Link Monitor

Link Monitor catalogs links in published content and reports broken links, internal redirects, and entries without incoming links. It also adds an SEO checklist to the EmDash editor.

## Install from npm

Run `npm install @emdashjetpack/link-monitor`. In your Astro config, import the default descriptor from `@emdashjetpack/link-monitor` and add it to the `sandboxed` array of your existing EmDash integration.

This package declares `network:request:unrestricted` to check hosts found in published links. For deployments that can specify approved hosts, use [Scoped Link Monitor](../link-monitor-scoped/README.md). Choose one installation method for each plugin on a site.
