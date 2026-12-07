# Link Monitor Unrestricted

This package checks links across any public HTTP or HTTPS host referenced by published content. It requests EmDash's unrestricted network capability, so operators should choose it only when the standard allowlist-based [Link Monitor](../link-monitor/README.md) does not cover their use case.

The unrestricted capability still uses EmDash's network bridge protections. It is intended for content that links to many changing external destinations.

## Install from npm

Run `npm install @emdashjetpack/link-monitor-unrestricted@0.6`. In your Astro config, import the default descriptor from `@emdashjetpack/link-monitor-unrestricted` and add it to the `sandboxed` array of your existing EmDash integration. For upgrades or earlier npm releases, see the [0.5 upgrade paths](../link-monitor/README.md#upgrade-from-05).

This package declares `network:request:unrestricted` to check hosts found in published links. For deployments that can specify approved hosts, use [Link Monitor](../link-monitor/README.md). Choose one installation method for each plugin on a site.
