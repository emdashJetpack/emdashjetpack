# Newsletter

The public subscribe route accepts an email and an optional `listId`, which defaults to `default`. One normalized email belongs to one list per site. A request for a different list returns `list_mismatch` and preserves the existing subscription. A confirmed subscriber on the same list receives `confirmed` without another email. An unsubscribed address can join its original list again through double opt-in. This keeps the subscriber record and issues fresh confirmation and unsubscribe links.

Publish digests go to currently confirmed subscribers on the configured list. Newsletter admin shows pending, delivered, failed, uncertain, and skipped recipient counts for the ten most recent jobs. An interrupted send has an uncertain outcome and is kept for review. Retryable sends have a three-attempt limit.
