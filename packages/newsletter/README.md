# Newsletter

Newsletter collects double opt-in subscriptions and can email confirmed subscribers when you publish a post. Confirmation and digest messages use your site's EmDash email provider.

## Setup

1. Configure your site's [EmDash email provider](https://docs.emdashcms.com/guides/email/) and send a test email.
2. Install Newsletter through EmDash Admin's Registry when available, or run `npm install @emdashjetpack/newsletter` and register its default descriptor under `sandboxed` in your EmDash integration. Use one install method per site and confirm Newsletter is active in **Plugins**. [npm configuration example](../../README.md#install-add-ons-from-npm)
3. Open **Newsletter** in EmDash Admin. Copy the full **Signup form** snippet into a public page template on the same site, then publish or deploy that page. Use a template that renders the form and allows its script.
4. Enter that page’s path, such as `/newsletter`, in **Signup page path** and save. Newsletter uses that page for signup feedback and for the buttons that confirm or unsubscribe a reader. The snippet includes the installed plugin’s route automatically.

This setup works with the Registry install without `@emdashjetpack/astro` or a plugin ID environment variable. Already using the Astro companion’s `/jetpack/newsletter` route? You can keep it by leaving **Signup page path** blank. To switch, deploy the copied snippet and save its path before removing the Astro newsletter integration. Existing subscribers and email links continue to work after the switch.

## Verify delivery

1. Submit a test address through the signup form. Check that **Newsletter** in EmDash Admin shows a pending subscriber.
2. Open the email's confirmation link and submit the confirmation form. Check that the subscriber is confirmed.
3. On a test site, enable **Queue digest email on publish** under **Newsletter**, save, and publish a post. Wait for the scheduler, then check the inbox and **Recent digest deliveries**.
4. Open the digest's unsubscribe link and submit the unsubscribe form. Check that the admin count shows the subscriber as unsubscribed.

## Subscriber data

The plugin stores subscriber addresses, list IDs, subscription status, confirmation and unsubscribe tokens, and digest delivery state in plugin storage. Its content permission resolves published post links. Email goes through the provider configured in EmDash.

## Language-specific digests

To offer one language per signup, add a field inside the first form in the copied snippet.
For example, on a French page use `<input type="hidden" name="locale" value="fr">`.
Alternatively, let readers pick a language with a required `<select name="locale">`.
The JSON subscribe route accepts the same optional `locale` alongside `email` and `listId`.

Use the entry's EmDash locale. Matching ignores case but distinguishes `fr` from `fr-CA`.
Omit the field for all languages, as with existing subscriptions. A post without a recognized
locale goes only to readers with no preference. The recipient cap applies first to exact
matches, then to readers following every language. Delivery checks the preference again.
A confirmed address must unsubscribe and confirm a new signup to change languages.
This filters which posts trigger mail. The built-in email copy remains in English.

## Subscription and digest behavior

The public subscribe route accepts an email and an optional `listId`, which defaults to `default`. One normalized email belongs to one list per site. A request for a different list returns `list_mismatch` and preserves the existing subscription. A confirmed subscriber on the same list receives `confirmed` without another email. An unsubscribed address can join its original list again through double opt-in. This keeps the subscriber record and issues fresh confirmation and unsubscribe links.

The copyable form signs readers up for the configured digest list. Opening a confirmation or unsubscribe link displays a button. The plugin changes the subscription only when the reader submits that action.

Each publish digest queues up to **Maximum recipients per digest** confirmed subscribers on the configured list. The default is 50 and the admin setting accepts 1 through 100. Newsletter admin shows pending, delivered, failed, uncertain, and skipped recipient counts for the ten most recent jobs. When a new job reaches its limit, the report also shows how many confirmed subscribers were left out. An interrupted send has an uncertain outcome and is kept for review. Retryable sends have a three-attempt limit.
