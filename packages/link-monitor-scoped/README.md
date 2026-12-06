# Scoped Link Monitor

The checked-in example allows `example.com` and `other.test`. To provision a sandbox for your site, run `pnpm --filter @emdashjetpack/link-monitor-scoped provision-hosts docs.example.com assets.example.com` from the checkout. The command updates the runtime list and the manifest together. A `*.example.com` pattern also matches the base host. Validate and build the plugin after changing the list, then install your configured bundle. The allowlist is part of the sandbox permission declaration.

The report lists out-of-scope URLs separately. The checker sends requests only for allowed URLs. Published URLs are eligible for a recheck after 24 hours, with up to six checks per hourly run.

Include the publication hostname in the allowlist to check its relative content links over HTTP. The incoming-link report uses saved links between published entries and can run without an HTTP request.
