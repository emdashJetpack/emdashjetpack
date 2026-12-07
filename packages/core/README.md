# Jetpack Core

The analytics beacon accepts a same-site pathname and stores daily pageview totals without cookies. Query strings and fragments are discarded, and configured path exclusions apply to the pathname. Scheduled cleanup removes old rollups in batches using the configured retention window, which counts UTC days including today.

Open **Jetpack** in EmDash Admin to see today's UTC pageview total and the five most-viewed paths.

The related-post route ranks published entries by shared taxonomy terms. The starter falls back to recent posts when no ranked entries are available.

## Setup in EmDash Admin

Find [EmDash Jetpack](https://plugins.emdashcms.com/plugins/@alexasomba.bsky.social/emdashjetpack) in Registry, review its permissions, and install it. Open **Jetpack** in EmDash Admin for Jetpack Setup. To try internal link suggestions, open a saved post that shares a tag with another published post.

Use [the Astro companion](../astro/README.md#setup) to send pageviews and show related posts on your public site.

## Install from npm

For a site that manages plugins in Astro config, install Core as a project dependency:

```sh
npm install emdashjetpack
```

Import its sandbox descriptor and add it to your existing EmDash integration:

```js
import emdash from "emdash/astro";
import jetpack from "emdashjetpack";

emdash({
  sandboxRunner: "@emdash-cms/cloudflare/sandbox",
  sandboxed: [jetpack],
});
```

Keep the sandbox runner appropriate to your host and choose one Core install path per site. [EmDash sandbox setup](https://docs.emdashcms.com/deployment/plugin-sandbox/)
