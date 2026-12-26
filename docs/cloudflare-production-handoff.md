# Cloudflare private workspace pilot (release gate)

The existing main branch and live Workers remain the rollback baseline. This branch
does not itself publish an application or change Vercel or DNS.

## Resources and cost controls
- Keep the three existing Workers and static assets. Keep Workers Free.
- Separate D1 databases: `hitech-admin-prod` and `hitech-billing-prod`. Both are created empty in APAC. The common versioned migration is in `cloudflare/migrations/0001_workspace.sql`.
- Admin and billing use an allowlisted owner and Cloudflare Access JWT, with separate audiences. Use Worker-level protection covering production URLs, preview URLs and any future custom domain. No public bypass rule. Do not enable any paid products.
- No R2, KV, Queues, Durable Objects, email service, billing subscription or external account required by this pilot. Media uploads and public enquiry intake remain explicitly unavailable; do not enable R2 without separately reviewing activation/costs and validating uploads.
- Per Cloudflare's [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) and [pricing](https://developers.cloudflare.com/workers/platform/pricing/): 100,000 Worker requests per day and 10 ms CPU/request on Free; static assets that do not invoke Worker code are free. D1: 5 million rows read and 100,000 rows written per day across account; 10 databases, 500 MB per DB, 5 GB total. Free quotas are hard limits: requests can fail; no paid upgrade is approved. See [D1 limits](https://developers.cloudflare.com/d1/platform/limits/).
- D1 default APAC region is a location hint, not legal data residency guarantee.

## Secure staging sequence (do not skip)
1. Enable only Zero Trust Free in the dashboard. Create separate worker-level Access apps with exact client-approved owner email and one-time PIN. Reject all other identities. The connector could not activate a subscription. Record the team domain and each application audience privately.
2. Copy each Wrangler template locally; replace the all-zero DB ID with the verified DB ID. Do not commit actual account settings, email allowlists, client data or secrets. Configure `ACCESS_TEAM_DOMAIN`, `ACCESS_AUDIENCE` and `HITECH_OWNER_EMAIL` as private Worker runtime configuration. Keep `HITECH_POSTING_APPROVED=no`. Deny API access if any setting, binding or verified assertion is missing.
3. Run the tests below in a separate local/pilot environment with synthetic fixtures only. Do not import IndexedDB data into shared storage. Test two-device reads and conflicts, idempotency and D1 runtime limits. Verify the actual Worker free CPU and request metrics with real pilot workloads.
4. Test Access login, denied account, logout, expiry, all API/asset/preview paths, and direct worker/custom-domain bypass attempts. Preserve last known good deployment version and keep the production app protected on rollback. Never roll back to an unprotected production-data endpoint.
5. After approval, bind each D1 database only to its corresponding Worker, deploy the verified artifacts, confirm HTTP health and repeat authenticated synthetic checks. Delete no production records; use a local/pilot DB for writes. Do not attach domains until cutover approval.
6. Client must approve GST identity and address, numbering, HSN/rates, stock and balances, terms, banking, users and public contact details. The live website enquiry transport is an unsent draft. Admin publishing is a private snapshot, not a live site update. Implement/test the public-only projection transport, enquiry ingestion with spam control and approved privacy notice, and authenticated media uploads before claiming full delivery. Approve accounting and posting behavior before ever setting `HITECH_POSTING_APPROVED=yes`.

## Local validation
```sh
npm ci
npm run lint
npm run typecheck
npm test
# Cloudflare mode, no credentials and no remote deploy:
HITECH_WORKSPACE_STAGE=production NEXT_PUBLIC_ADMIN_MODE=cloudflare npm run build:cf:admin
HITECH_WORKSPACE_STAGE=production NEXT_PUBLIC_BILLING_MODE=cloudflare npm run build:cf:billing
# local D1 integration, using a fresh isolated file; never add --remote:
cd apps/admin
npx wrangler d1 migrations apply DB --local
npx wrangler deploy --dry-run
```
The three synthetic tests use actual SQLite transactions, a strict D1 interface
and a generated local RSA key. They exercise persisted billing drafts, admin
catalogue edits, conflict/replay handling and signed identity rejection. They do
not constitute live OTP, real D1 runtime, multi-device UI or full financial UAT.

## Persistence boundary
The server executes allowlisted domain commands against revisioned record rows.
A CAS revision, guarded row changes and append-only command receipt are committed
in one D1 batch. Browser snapshots, demo users and proposed roles are not
authoritative. Owner-only pilot; user-management and demo reset commands cannot
modify production. The repository currently loads the entire workspace per call;
benchmark and paginate/query individual collections before larger operational
volume. Financial posting needs stronger field/schema validation, tax policy
verification, accounting review and comprehensive integration testing.

## Recovery
D1 Free Time Travel retains seven days. Before migration and at an approved
cadence, export each database to an encrypted client-controlled destination.
Test restores in an isolated database; reconcile invoice IDs, number counters,
ledger quantities, payments and audit receipts. Do not use public GitHub or
paste real records into chat. Longer-term backups are an explicit launch
requirement, not enabled by creating D1. Use [Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/)
and [D1 export](https://developers.cloudflare.com/d1/best-practices/import-export-data/).
