# Issue43 actual Stripe sandbox checkpoint

Actual test account access was verified using only the privately supplied sandbox key read in-process. Account access succeeded; balance.livemode was false; charges and payouts were enabled. No key or balance values were printed.

The exclusively owned localhost:53952/bundleen_issue43_test_live database has the52 PR73 migrations. Application domain methods accepted a visit billing offer, created a real sandbox Customer and off-session SetupIntent, confirmed Stripe's documented pm_card_visa fixture and persisted the verified card ending4242. A fresh customer PaymentIntent query returned no intents: saving the card did not charge it. These are first-run results, not authenticated browser evidence.

Connect Express account creation through the existing Accounts-v1 domain implementation returned HTTP400 StripeInvalidRequestError. Stripe reported that Accounts-v1 support must be enabled for a supported compatibility scenario, or the integration must use Accounts-v2. No account/onboarding link was created. Root owns inspection of the API-policy setting after requested browser login; no policy was changed by the tester. Do not repeatedly retry account creation while this prerequisite is unchanged.

Charges, provider transfers, partial/full refunds and reversals remain untested against real Stripe. Their harness scenarios are skipped behind active onboarding. Receipt-email delivery and authenticated browser/bank challenge acceptance are not established. The manager separately verified signed Stripe CLI delivery into the actual local webhook inbox and rejection of an invalid signature; the listener has stopped cleanly.

## Private execution prerequisites

- Explicit TEST_DATABASE_URL for the exact owned loopback database and runner_cards role; no shared environment loading.
- Private /private/tmp/bundleen-stripe-test-key containing only the sandbox key. Never commit it or paste it into chat.
- Manager-owned CLI listener before new Stripe objects are created. The local CLI path is /private/tmp/bundleen-stripe-cli/node_modules/.bin/stripe; signing secret lives separately in the private webhook-secret file.
- Current evidence is stored in `.stripe-sandbox-private/evidence.json` (directory0700/file0600, ignored). The historical temporary evidence file is unavailable; reconcile historical resources before resuming.
- Historical artifact flags explicitly skip the corresponding tests. They do not count as fresh passes and do not prove that a reset database or changed account still owns earlier resources. Resume of partial financial work needs a reviewed reconciliation of DB/account/resource identity; do not delete evidence merely to force a fresh run.
- Policy-recheck flags do not bypass the evidence guard. Missing evidence blocks mutations; a separate fresh run requires explicit reviewed acknowledgment. Existing financial progress requires record-only reconciliation.

Only local fixture Blob transport and database injection are substituted; Stripe SDK/domain calls are real sandbox operations. No production/shared database, live charge, external email delivery or security-policy change occurred. Final harness typecheck/diff results are in the manager handoff.

## Priority and recovery — 2026-11-28

User explicitly prioritized Stripe integration. It is now the active engineering issue; analytics implementation is parked with its durable checkpoint, and live PostHog setup remains parked by user decision.

Restored exact PR73 head7b8dbf9318bf63f60244666a8d3a2d792f9f67b6 into the attached workspace `.engineering-recovery/issue-43`. Existing historical tests remain evidence of earlier work, not fresh sandbox verification. The temporary sandbox secret, publishable key, webhook secret and resource evidence files are unavailable. Do not infer that historical Stripe resources were deleted, replay charges, or recreate objects without ownership reconciliation.

Dashboard inspection is deferred at the user’s request. No compatibility setting changed. Next: complete and independently review Accounts v2 integration, restore scoped API test access, reconcile historical account/resources, then run actual sandbox acceptance.

User steering: continue without dashboard sign-in. Browser handoff ended; do not repeatedly request login. Engineering is evaluating Accounts v2 against the existing Express/separate-charges-and-transfers contract using official Stripe documentation, without changing compatibility/security settings. A fresh restored-branch TypeScript check and 196 focused Stripe tests across14 files passed; these use synthetic transports and do not satisfy actual sandbox acceptance. Dependencies installed without lifecycle scripts, Prisma client generated; no database migrated.


### No-dashboard implementation handoff

Accounts v2 creation and onboarding links now preserve Express application fee/loss responsibility and merchant/recipient capability requests. New providers explicitly confirm US business country through the form and strict authenticated API. Existing account IDs are reused and freshly checked for provider ownership before link creation. Strict charges/payouts/transfers readiness remains unchanged. Independent source review and 38 Connect checks passed.

Fresh local full suite: 2,918 tests across178 files passed before the final new form/API tests; the final focused Connect/API/component suite passed59 checks. TypeScript is checked separately. Direct Next build did not run migrations: first attempt failed font DNS; network-enabled retry failed in next/font Google Inter loader (null property1). Build remains an open gate.

The evidence resume guard was committed as651f22a; subsequent metadata-null checks fail closed and the synthetic provider fixture explicitly supplies US. Historical private evidence must be reconciled; do not use a fresh-run acknowledgment to hide lost progress.

Outstanding: restore only scoped sandbox API access via the already-requested private key file (currently absent); reconcile historical resources; verify actual v2 account creation, hosted onboarding and v1 snapshot event interoperability; finish real card/charge/transfer/failure/refund and browser acceptance. Durable application account-creation attempt recovery after a lost response beyond Stripe idempotency retention remains an unresolved review limitation. Keep PR73 draft and issue43 open. Root owns these next steps; the user need not sign in to the dashboard for continued code work. No live Stripe activation, security-policy change, shared migration or production deployment performed.


### Sandbox access restored and Accounts v2 verified — 2026-11-28

User restored the private sandbox key. Read-only balance/account checks confirmed test mode; no secret was printed. One historical tagged SetupIntent and zero customer PaymentIntents matched the existing isolated database's agreement, payer/customer, card and visits exactly. Reconstructed private evidence without reseeding or fresh-run acknowledgment. Accounts v2 read access succeeded (page size10).

Restored official Stripe CLI1.55.15. Fresh signed HTTP delivery to the actual local durable inbox and invalid-signature rejection passed (1 test). The temporary tagged webhook customer was deleted by harness cleanup and listener stopped cleanly.

Actual onboarding exposed Stripe's required recipient contact email. Fixed new-account creation to use the authenticated verified provider's validated stored email; existing accounts remain unchanged. Independent source review,67 Connect/API/UI tests and TypeScript passed. Real onboarding retry then passed (1 test,2 financial/card scenarios deliberately skipped): sandbox account and hosted link created; account remains restricted, charges/payouts false and transfers inactive. The strict award/payout gate correctly rejects it. No charge, transfer or refund was run.

Next owner: provider/user completes sandbox hosted onboarding with business details, test bank details and terms acceptance (not dashboard login). Root requested whether to open that page; do not accept terms on the user's behalf. Root then reconciles account identity/readiness and restarts signed listener before real financial acceptance. Private current account/link/evidence stay in ignored owner-only storage. Current f841b78 Vercel check passed; the earlier local font-loader failure remains distinguished from that successful hosted build. PR73 stays draft; issue43 remains open.

### User-authorized disabled beta release — 2026-11-28

User requested merging the sandbox work into the production app and marking it beta. This supersedes the prior keep-draft handoff only for a disabled sandbox beta release, not live payment activation or completion of issue43. Current main f7d12ee integrated cleanly. Stripe-specific UI now displays Beta and retains no-real-money wording.

Vercel project bidbundle production metadata has no Stripe keys or STRIPE_TEST flags. Added production VERIFY_STRIPE_BETA_RELEASE=1 so the production build must execute a read-only preflight before migrate deploy. The guard checks dynamic repository migration checksums against active history, prerequisites, relevant data consistency and absent Stripe credentials/enabled flags, using timeouts and rollback. Failures stop the build before migrations and disclose no connection details. This guard must remain enabled until a separately reviewed activation change.

Reviewed18 migration files: additive schema/guards, claim-payer and historical-transfer backfills, no table/column drops or row deletions. Production preflight executes inside the build with its existing database access; no production secret was retrieved. Existing52-migration synthetic database separately checked. Any deployment failure is a release blocker; do not mark issue43 resolved after beta merge. Remaining hosted onboarding, real financial acceptance and durable account-creation recovery continue separately.
