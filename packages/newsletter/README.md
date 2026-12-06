# Newsletter

Newsletter collects double opt-in subscriptions and can email confirmed subscribers when you publish a post. Confirmation and digest messages use your site's EmDash email provider.

## Setup

1. Configure your site's [EmDash email provider](https://docs.emdashcms.com/guides/email/) and send a test email.
2. Install Newsletter through EmDash Admin's Registry when available, or run `npm install @emdashjetpack/newsletter` and register its default descriptor under `sandboxed` in your EmDash integration. Use one install method per site and confirm Newsletter is active in **Plugins**. [npm configuration example](../../README.md#install-add-ons-from-npm)
3. Install the [Jetpack Astro companion](../astro/README.md#setup). Add `NewsletterForm.astro` to your signup page and register `@emdashjetpack/astro/integration` to serve the confirmation and unsubscribe page. For a Registry install, set `PUBLIC_JETPACK_NEWSLETTER_PLUGIN_ID` to the Newsletter runtime ID shown in its Admin URL, then restart or rebuild the site.

## Verify delivery

1. Submit a test address through the signup form. Check that **Newsletter** in EmDash Admin shows a pending subscriber.
2. Open the email's confirmation link and submit the confirmation form. Check that the subscriber is confirmed.
3. On a test site, enable **Queue digest email on publish** under **Newsletter**, save, and publish a post. Wait for the scheduler, then check the inbox and **Recent digest deliveries**.
4. Open the digest's unsubscribe link and submit the unsubscribe form. Check that the admin count shows the subscriber as unsubscribed.

## Subscriber data

The plugin stores subscriber addresses, list IDs, subscription status, confirmation and unsubscribe tokens, and digest delivery state in plugin storage. Its content permission resolves published post links. Email goes through the provider configured in EmDash.

## Subscription and digest behavior

The public subscribe route accepts an email and an optional `listId`, which defaults to `default`. One normalized email belongs to one list per site. A request for a different list returns `list_mismatch` and preserves the existing subscription. A confirmed subscriber on the same list receives `confirmed` without another email. An unsubscribed address can join its original list again through double opt-in. This keeps the subscriber record and issues fresh confirmation and unsubscribe links.

Publish digests go to currently confirmed subscribers on the configured list. Newsletter admin shows pending, delivered, failed, uncertain, and skipped recipient counts for the ten most recent jobs. An interrupted send has an uncertain outcome and is kept for review. Retryable sends have a three-attempt limit.
