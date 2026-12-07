# @emdashjetpack/link-monitor

## 0.6.0

### Minor Changes

- [`abd5d36`](https://github.com/emdashJetpack/emdashjetpack/commit/abd5d36c53c9b07e5a8b6e1c7c286145bbd6dc4f) Thanks [@alexasomba](https://github.com/alexasomba)! - Make the standard Link Monitor use a declared host allowlist and add the separately named Link Monitor Unrestricted package for broad outbound checks.

## 0.5.2

### Patch Changes

- Show the EmDash Jetpack brand icon in plugin registry listings.

## 0.5.1

### Patch Changes

- Make each add-on installable from npm as a config-managed EmDash sandbox plugin. The archives include the shared runtime code and install without private workspace packages.

## 0.5.0

### Minor Changes

- [#33](https://github.com/emdashJetpack/emdashjetpack/pull/33) [`456e77d`](https://github.com/emdashJetpack/emdashjetpack/commit/456e77d972cb267750a6cb586176af6c19bc492e) Thanks [@alexasomba](https://github.com/alexasomba)! - Check links within published content, report internal redirects and entries without incoming links, and add a saved-entry SEO checklist. Jetpack Core suggests related destinations in the editor.

  Core and Link Monitor read saved revisions for editor checks. Core also reads collection routing, and both Link Monitor variants rebuild their incoming-link index.

## 0.4.0

### Minor Changes

- Add a paginated admin report that groups broken links by URL and shows the published entries to fix. Index each URL and recheck published links on a bounded schedule.

## 0.3.0

### Minor Changes

- Make Jetpack work through the sandboxed Astro starter, preserve concurrent analytics counts, sync indexes with published content, and require explicit newsletter confirmation and unsubscribe submissions.
