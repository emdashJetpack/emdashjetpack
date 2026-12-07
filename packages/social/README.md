# Social syndication

Enable delivery in the Social admin page and add up to five named HTTPS webhook destinations. Enter each name and URL on one line, such as `news https://example.com/webhooks/publish`. Publishing queues a delivery for each configured destination.

The webhook receives a JSON POST with `id`, `destination`, `collection`, `entryId`, `title`, and the public `url` with UTM tags. Return a 2xx response to acknowledge it and deduplicate requests using the `Idempotency-Key` header. The same delivery keeps its key on retry. HTTP 429 and 5xx responses receive up to three attempts. An interrupted or indeterminate send is recorded as uncertain and requires review. Other HTTP errors and removed destinations are marked failed.

Recent deliveries show each destination's status, attempt count, and last HTTP response. A queued delivery fails if its entry is deleted or unpublished. A published entry without a public URL has up to 24 hours from enqueueing to become routable. Existing experimental queue entries recorded before webhook support are preserved in storage and are not treated as acknowledged deliveries. Configure a destination and publish to create new webhook deliveries.
