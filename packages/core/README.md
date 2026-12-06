# Jetpack Core

The analytics beacon accepts a same-site pathname and stores daily pageview totals without cookies. Query strings and fragments are discarded, and configured path exclusions apply to the pathname. Scheduled cleanup removes old rollups in batches using the configured retention window, which counts UTC days including today.

The related-post route ranks published entries by shared taxonomy terms. The starter falls back to recent posts when no ranked entries are available.
