# emdashjetpack

## 0.1.1

### Patch Changes

- Make Jetpack work through the sandboxed Astro starter, preserve concurrent analytics counts, sync indexes with published content, and require explicit newsletter confirmation and unsubscribe submissions.
- Rank related posts by shared taxonomy terms in the starter and fall back to recent posts when the ranked list is empty.
- Strip query strings and fragments from analytics paths and prune daily totals outside the configured retention window.
