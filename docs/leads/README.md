# Founder Leads

Open **Leads** in the dashboard header. Filter by **New**, select a venue,
and use **Copy email** to copy the address. Only **Save changes** records a
follow-up. Choose **New**, **Replied**, **Site Visit**, **Pilot** or **Archived**.
To reopen a lead, change its status. Archiving retains the inquiry.

[Desktop list](leads-desktop.png) · [Saved site visit](site-visit.png) ·
[Narrow list](leads-mobile.png) · [Narrow detail](detail-mobile.png)

## Data and access

- The public SellMateCloud operation remains `POST /rental_inquiries`. Each
  normalized UUIDv4 is the ID of one document in `rental_inquiries`. Intake
  creates the document with `status: "New"` and a Firestore `created_at`.
- Private operations run in the dashboard's Next.js server. The fleet uses
  direct Firestore reads and commissioning has a client-selectable role.
  Neither authorizes Leads. The server uses Firebase Admin to verify a Firebase
  session and checks a verified email and exact configured UID on each read and
  update. Operator, role and machine headers cannot grant access.
- The sign-in form uses Firebase email/password with in-memory persistence.
  `POST /api/leads/session` exchanges a recent ID token for a one-hour HttpOnly,
  SameSite=Strict cookie scoped to `/api/leads`, Secure on HTTPS. The client
  signs out of the temporary Firebase session. `DELETE /api/leads/session`
  clears the cookie. State-changing requests require the exact configured
  Origin. API responses are private and no-store.
- `GET /api/leads?status=Site%20Visit&after=<uuid>` accepts two optional
  parameters and returns `{leads, next}`. Each page has up to 30 rows ordered by
  `created_at` descending, with a document cursor. A row has `id`,
  `business_or_venue`, `city`, `concept`, `created_at` and `status`. Dates in
  API responses use ISO UTC strings and display in browser local time.
- `GET /api/leads/{uuid}` adds `contact_name`, `email`, `intended_products`,
  `timeline`, `notes`, `source`, `linked_machine_id` and `updated_at`. Missing
  optional text is empty. Missing links and update timestamps are null.
- `PATCH /api/leads/{uuid}` accepts only the status and optional machine ID,
  for example `{"status":"Pilot","linked_machine_id":"demo_017"}`. It returns
  the saved detail. The server transaction checks that the lead exists and
  that any supplied machine ID identifies an existing `machines/{id}` document.
  IDs start with an ASCII letter or digit and contain at most 128 letters,
  digits, dots, hyphens or underscores. A blank UI field sends null.
  Omitting the link, setting it to null or saving another status clears it.
  A non-null ID with another status is rejected. No machine is written.
- Only `status`, `linked_machine_id` and the server timestamp `updated_at`
  change. The original contact fields, `created_at` and `payload_sha256` stay
  intact. The fingerprint never reaches the browser. API errors use
  `{error: string}`. Expect 401 for missing or invalid sessions, 403 for denied
  access or origin, 400 for invalid updates, 404 for absent leads and 503 for
  configuration or service failures.

## Local verification

Use an isolated checkout without a production environment file, a disposable
demo project, the repo's npm dependencies, Firebase CLI and Java 21. From
the dashboard root run the following in one terminal.

```sh
firebase emulators:start --only auth,firestore --project demo-sellmate --config firebase/leads.local.json
```

Use these settings for both the dashboard and the integration test terminals.

```sh
export NEXT_PUBLIC_FIREBASE_PROJECT_ID=demo-sellmate
export NEXT_PUBLIC_FIREBASE_API_KEY=synthetic-only
export NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:18784
export FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:18784
export FIRESTORE_EMULATOR_HOST=127.0.0.1:18781
export GOOGLE_CLOUD_PROJECT=demo-sellmate GCLOUD_PROJECT=demo-sellmate
export LEADS_ORIGIN=http://127.0.0.1:18783 LEADS_FOUNDER_UID=founder-local
```

Start `npm run dev -- --webpack --hostname 127.0.0.1 --port 18783` in the
dashboard terminal. In the test terminal, run `npm test`,
`npm run test:leads:emulator` and
`./node_modules/.bin/tsx --test firebase/tests/rules.test.ts`.
The integration test creates emulator-only verified identities and temporary
lead and machine fixtures. It removes its test documents. Visit
`http://127.0.0.1:18783/leads` directly. The disposable founder is
`founder@example.test` with password `example-only-local-2026`.
These are synthetic test credentials only. The existing fleet screen has its
own browser Firestore configuration and does not use this emulator setup.

To exercise intake, start SellMateCloud from the intake worktree with the
same demo project and Firestore emulator host and `RENTAL_INQUIRIES_ENABLED=1`.
Use the sample in its `RENTAL_INQUIRIES.md` with synthetic details. Refresh
Leads, save a status and repeat the original submission. The response should
still be `{"ok":true}` and the status should persist.

## Before release

1. Approve the Firebase sign-in provider and configure the verified founder
   account. Set server-only `LEADS_FOUNDER_UID` and the exact HTTPS
   `LEADS_ORIGIN` without a trailing slash. Remove all emulator settings.
   Keep Admin SDK credentials in the server runtime. Never use a public
   environment variable for a server credential.
2. Confirm the server identity has the minimum Auth verification, session
   creation, lead query/update and machine lookup permissions. Confirm client
   rules deny lead reads, lists and writes, including for authenticated users.
   Test session revocation, sign-out and origin enforcement in staging.
3. Verify or create a collection-scope composite index on `rental_inquiries`
   with `status` ascending and `created_at` descending for status filtering.
   Emulator success does not establish index availability. No deployed rules,
   identities or indexes were inspected or changed.
4. Review retention, access logging and authentication throttling. Keep
   contact fields, bodies and tokens out of logs. Follow the separate
   SellMateCloud release checklist before accepting public submissions.
