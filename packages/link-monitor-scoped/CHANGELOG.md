# @emdashjetpack/link-monitor-scoped

## 0.4.0

### Minor Changes

- [#33](https://github.com/emdashJetpack/emdashjetpack/pull/33) [`456e77d`](https://github.com/emdashJetpack/emdashjetpack/commit/456e77d972cb267750a6cb586176af6c19bc492e) Thanks [@alexasomba](https://github.com/alexasomba)! - Check links within published content, report internal redirects and entries without incoming links, and add a saved-entry SEO checklist. Jetpack Core suggests related destinations in the editor.

  Core and Link Monitor read saved revisions for editor checks. Core also reads collection routing, and both Link Monitor variants rebuild their incoming-link index.

## 0.3.0

### Minor Changes

- Add the paginated link report and scheduled rechecks to the scoped monitor. Provision the allowed hosts through one command that updates the runtime policy and manifest together.

## 0.2.0

### Minor Changes

- Make Jetpack work through the sandboxed Astro starter, preserve concurrent analytics counts, sync indexes with published content, and require explicit newsletter confirmation and unsubscribe submissions.
