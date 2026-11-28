# Decision record

Short notes on choices a future developer would otherwise have to guess at. Newest last.

## D-001 TypeScript, Next.js and Postgres on Google Cloud (27 Nov 2026)

Approved by Tom. One language for the app and the jobs. Postgres, because the OS is mostly editing tasks, approvals and targets, which suits a relational database; BigQuery (which Tank uses) suits analytics, not this. Google Cloud, because Tank already runs there.

## D-002 Separate Google Cloud project (28 Nov 2026)

`bootbuddy-os`, separate from Tank's `gooseneckseo` but on the same billing account. Tank serves other businesses, so keeping them apart keeps access and costs clean. The OS reads Tank through Tank's JSON API.

## D-003 Allow-list sign-in, checked on every request

Google proves who someone is; the `users` table decides whether they get in and what role they have. `requireUser()` re-reads the user on every request, so switching someone off works immediately. The first admin is created from `BOOTSTRAP_ADMIN_EMAIL`, only while the table is empty, so no email address lives in the code.

## D-004 Cache Components off

Next.js 16 offers Cache Components. Every screen here is live, per-user data behind sign-in, so the classic dynamic model is simpler and less surprising. Revisit if a page becomes slow.

## D-005 One table for all work

Tasks, milestones, briefs, approvals, experiments, SEO actions and PO dates are all rows in `work_items` with a `type`. The calendar is a view over their dates, not a separate store. This is what lets one calendar and one "My work" list cover everything.

## D-006 Data refresh twice a day (28 Nov 2026)

Shopify, Amazon, both ad platforms and Zendesk sync at 6am and 2pm; the rest daily. Agreed with Tom to keep costs predictable.

## D-007 Migrations as a Cloud Run job

Migrations run from the same image as the app, as a one-off job before each release that changes the schema, never automatically on app start-up (two instances starting together could race).
