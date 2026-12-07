# Jetpack CRM

Submit JSON to `POST /_emdash/api/plugins/emdashjetpack-crm/leads` from your site. The form accepts an email address, optional name, source, tags, and a note. Notes appear in the contact timeline.

New contacts start at the lead stage. Repeat submissions match the normalized email and keep the original contact ID and stage. Tags are merged and each accepted submission is recorded in the timeline.

This release stores contacts in the CRM plugin's storage. To verify a form, submit a test lead and check the response envelope for its contact ID. The staff contact workspace is still in development.

A successful response provides `data.ok`, `data.contactId`, and `data.created` inside the EmDash response envelope. Invalid input returns `data.error: invalid_payload`. A filled `website_url` honeypot returns `data.error: spam_rejected`. Both outcomes leave contacts unchanged.
