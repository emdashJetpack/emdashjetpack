# Jetpack for Astro

Use these site components with the Jetpack plugins installed on your EmDash site.

## Setup

```sh
npm install @emdashjetpack/astro
```

Add `JetpackAnalytics` to your layout and `RelatedPosts` to a post template. Pass the saved EmDash entry ID to `RelatedPosts`.

```astro
---
import JetpackAnalytics from "@emdashjetpack/astro/components/JetpackAnalytics.astro";
import RelatedPosts from "@emdashjetpack/astro/components/RelatedPosts.astro";

const { entry } = Astro.props;
---

<JetpackAnalytics />
<RelatedPosts contentId={entry.id} />
```

For plugins registered in Astro config, the components use the plugin slug by default. For plugins installed through EmDash Registry, use the installed runtime ID from the plugin’s Admin URL under `/_emdash/admin/plugins/<id>`. Set only the IDs for the registry-installed plugins your site uses:

| Plugin      | Astro environment variable             |
| ----------- | -------------------------------------- |
| Core        | `PUBLIC_JETPACK_CORE_PLUGIN_ID`        |
| CRM         | `PUBLIC_JETPACK_CRM_PLUGIN_ID`         |
| Newsletter  | `PUBLIC_JETPACK_NEWSLETTER_PLUGIN_ID`  |
| Memberships | `PUBLIC_JETPACK_MEMBERSHIPS_PLUGIN_ID` |

For example, add `PUBLIC_JETPACK_CORE_PLUGIN_ID=r_pevqnqnmktkujhfu` to the site’s `.env` for the official Jetpack Core registry install. These IDs are public route segments. Restart the dev server or rebuild after changing them.

| Optional feature | Site setup                                                                                                                                                                      |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CRM              | Add `LeadCaptureForm.astro` to a page that should accept leads.                                                                                                                 |
| Newsletter       | Configure EmDash email, add `NewsletterForm.astro`, and register the default Astro integration from `@emdashjetpack/astro/integration` to add the confirmation page.            |
| Memberships      | Configure the subscription provider, register the default Astro integration from `@emdashjetpack/astro/integration-membership`, and wrap member content in `PaywallGate.astro`. |

Import components from `@emdashjetpack/astro/components/<Name>.astro` and add Astro integrations to the site’s existing `integrations` array.
