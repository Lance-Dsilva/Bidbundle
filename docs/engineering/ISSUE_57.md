# Issue 57: consent-based product analytics

This branch is a **partial, disabled-by-default implementation** of [issue #57](https://github.com/Lance-Dsilva/Bidbundle/issues/57), not a completed pilot funnel.

## Implemented

- Account-level explicit opt-in, equal allow/decline choices, persistent preference control, revocation, and a versioned consent record. No tracking before opt-in; no retrospective replay. Signed-out visitors are not tracked in this phase.
- No third-party browser SDK, autocapture, session recording, browser URLs, IP, user-agent or form values. The initial account-only implementation used no analytics cookies; the later isolated anonymous-consent draft below adds one explicit-opt-in first-party bearer cookie. Only internal user IDs and allowlisted `communityId`, `requestId`, category and role are exported. Server context comes from authorized stored business records.
- Durable events with deterministic UUIDs; concurrent drains lock rows, recheck consent, suppress revoked queues, and retry transport errors with backoff. Event time and UUID survive retries. Delivered event IDs remain to deduplicate business retries. Withdrawal stops future export; it cannot retract previously sent events.
- Existing signed daily outbox and five-minute reminder workers drain a maximum of ten analytics events per invocation. No new scheduler or external account is provisioned.
- Current hooks: successful provider bid submission (one per bid, not each revision), successful award, completed neighborhood resident visit, submitted visit review, and committed roster import (one milestone per manager/community). HOA visits on current main have no frozen resident identity: their completion event is deliberately omitted until #43 supplies the frozen payer; never substitute the unit’s current occupant. These nonfinancial hooks are best-effort after business commit; outages can lose these optional events. Payment hooks **must** use transactional enqueue instead.

## Enable only after deployment verification

1. The analytics schema shipped in the approved disabled-beta release through PR75. Current released main119e7 has 71 applied migrations. Do not replay historical migrations; verify the current release guard before any future deployment.
2. Configure `PRODUCT_ANALYTICS_ENABLED=1`, server-only `POSTHOG_PROJECT_KEY` (the project's `phc_` ingestion key), and the matching region `POSTHOG_HOST=https://us.i.posthog.com` or `https://eu.i.posthog.com`. A personal API key is rejected. Do not put keys in chat, source, browser environment, or logs.
3. Confirm the existing signed outbox workers run, an account can decline/allow/revoke, and approved synthetic events appear in the intended PostHog project. No live PostHog delivery has yet been tested.
4. Reconcile the consented sandbox cohort's payment event UUIDs and counts against the durable Stripe ledger. Analytics excludes nonconsenting accounts, so its payment totals deliberately cannot equal all account-wide Stripe traffic. Operational accounting remains authoritative.

## Integration contract for sibling issues

Use `enqueueProductEvent(tx, { userId, event, eventId, properties, occurredAt })` **inside the same Prisma transaction** as the durable financial transition, or its explicitly documented retryable inbox finalization marker after financial reconciliation. `tx` must be an interactive transaction. `userId` is the actual consenting resident/payer, not the operator or webhook caller. `eventId` identifies the stable business milestone, not a delivery attempt. Payment outcomes must deduplicate by the frozen economic payment/charge identity and outcome, even when Stripe sends distinct webhook IDs. The same event/user/eventId deduplicates across retries.

For optional already-committed nonfinancial actions, `captureProductEvent(...)` swallows only analytics errors. `captureRequestProductEvent` loads stored community/category context; `captureVisitProductEvent` attributes completion to the resident. Never call any capture helper merely because a browser says a transaction succeeded. Do not accept arbitrary properties from clients.

Remaining hooks and dependencies:

| Events | Required source |
| --- | --- |
| `invite_opened`, `request_viewed`, `join_started` | #48 approved share/invite flows; logged-out consent design still required |
| `joined`, `tier_unlocked` | #49 actual enrollment and committed price changes |
| `card_saved`, `payment_succeeded`, `payment_failed` | #43 verified card association and webhook ledger transitions |
| `rebooked` | #56 actual renewal success |
| `hoa_onboarding_started`, `provider_applied`, `provider_verified` | Existing onboarding/admin paths still to instrument with authoritative actor consent |

All event names are allowlisted now; the existence of a name is not evidence that a hook is implemented.

## Dashboard specification (not yet provisioned)

Create a private PostHog dashboard named **Bundleen pilot conversion** in the approved test project. Use an event-property filter `communityId` on each insight, and a 30-day window. Save:

1. Ordered unique-user funnel: `invite_opened` → `request_viewed` → `join_started` → `card_saved` → `joined` → `payment_succeeded` → `rebooked`. Scope to opted-in cohort and hold `communityId` constant. Show both conversion rate and absolute counts.
2. `bid_submitted` total count broken down by `requestId`. Each provider's single bid counts once; revisions do not create new bids.
3. `payment_succeeded` and `payment_failed` counts by day for the consented test cohort. This is measurement, not an accounting ledger.
4. Roster homes/invited denominator and average savings vs solo price: **pending** authoritative aggregate counts and #49 solo-price data. Do not label `hoa_roster_imported` event count as roster household count, or infer savings from incomplete values.

Full issue acceptance remains blocked on these integrations, dashboard creation, and actual Stripe/PostHog reconciliation. Keep the issue open. Historical PR75 was merged as a disabled beta; PR85 contains the next bounded hooks and does not resolve the whole issue.

## Validation

- `npm test -- tests/product-analytics.test.ts tests/product-analytics-consent.test.tsx`
- `npm run typecheck`
- Dedicated synthetic DB: `DATABASE_URL=postgresql://...@127.0.0.1:53957/bundleen_analytics_test npx vitest run --config vitest.analytics.config.mts`. The suite refuses all other hosts, ports and database names. Transport is mocked; it cannot send real events.
- Independent review corrected optional worker failure isolation and documented the HOA payer integration gate.
- Direct Next build and TypeScript passed. Five real PostgreSQL transactional/concurrency cases passed.
- Full suite at initial implementation: 2486/2490 passed; four known baseline neighborhood enrollment reconciliation failures remain.

References: [PostHog capture API](https://posthog.com/docs/api/capture), [data collection controls](https://posthog.com/docs/privacy/data-collection), [dashboard API](https://posthog.com/docs/api/dashboards).

## Recovery checkpoint — 2026-11-28

PR75 remains draft/open at 8fdf4f718fc6e0fb6d01e5f2928dfafbb54e20d5. The former temporary analytics clone and its unpublished source, migrations and tests are unavailable: directory skeletons remain but no Git objects or files were recovered. Historical test results describe the interrupted source and do not verify this restored checkout.

Restored the exact pushed branch into `.engineering-recovery/issue-57` under the attached workspace. Fetched unchanged, open dependency branches: PR77 sharing1d73e08565eb4c02ae3b33b8d10e18670d428646 and PR79 recurring326e5b2e4a62f7dac1d70eb0e4f6d06fdfc02713. Backend specialist is the sole dependency integration writer. Anonymous specialist performed read-only recovery and confirmed its last implementation was uncommitted/unverified; signed-in page capture and nonblocking join capture were still planned. No overlapping implementation writers authorized yet.

Next actions: integrate those dependencies; reconstruct consent epochs and authoritative webhook payment events, scoped operational/consented dashboard, explicit anonymous visit linkage, and contemporaneous optional signup consent. Independently re-run unit, build, PostgreSQL concurrency and browser checks before publishing implementation. Use durable workspace evidence and scoped commits to avoid dependence on temporary files.

Acceptance remains community-scoped full conversion, consent/no-PII guarantees and actual Stripe test-count reconciliation. External prerequisites remain Stripe sandbox Connect access and approved PostHog project/region/configuration. No live analytics, production deployment, shared migration or issue closure occurred. Flutter42 and SMS53 remain parked.

Recovery baseline verification: local dependency merge commits042239c and482ec51 preserve the pushed sharing/recurring branches. Dependency installation completed with scripts disabled. Prisma client generation and TypeScript passed; 51 focused analytics-consent, HOA-share UI and recurring-plan UI checks passed across four files. No migration or external transport ran. Full build/full suite remain pending.

Current bounded ownership: backend specialist reconstructs account consent epochs/initial-grant serialization/strict transport acknowledgment in existing analytics schema/module/tests plus19000 only. Reviewer independently checks dependency merges; anonymous implementation waits for schema freeze. Next manager action: review the bounded epoch commit and verify its tests, then assign separate anonymous reconstruction and dashboard work. Remote PR75 is still8fdf4f7; local recovery is not merge-ready.

Independent dependency review approved042239c/482ec51 with no findings: exact three-parent schema field/attribute union, dependency/lock consistency, default-off flags, manager capability props, private sharing headers/font tracing and financial-before-optional worker ordering verified. This approval covers dependency integration only, not the unfinished analytics reconstruction.

Bounded reconstruction commit738664b08de098f4e56c941c3a203e19dd85f53b: account consent epochs/grant-time checks, stable User→Consent initial-grant serialization, exact-epoch export suppression and numeric status1 acknowledgment. 45 focused analytics checks, client generation, TypeScript and diff checks passed. Migration19000 remains unapplied; PostgreSQL concurrency, browser and independent epoch review remain pending. Legacy hooks without authoritative occurredAt intentionally suppress collection, so this is not feature-complete. Both specialists finished their bounded tasks; no active implementation writer remains. Next owner: manager assigns independent epoch review/concurrency verification, then separate anonymous/schema20000 reconstruction and authoritative business hooks. PR75 remote remains8fdf4f7; updated handoff comment7238958691. Nothing merged to main, deployed or enabled.

User decision — 2026-11-28: no PostHog project exists; keep live analytics setup parked. Do not provision a project, request keys, enable live export or treat live validation as complete. Continue local implementation and verification independently. Revisit live setup only when the user resumes it.

## Verified reconstruction milestone — 2026-11-28 evening

Consent epochs and persisted visit/review timestamps independently reviewed. Completion attribution uses the stored resident and completedAt; reviews require the explicit author and published persisted review, using its identity and createdAt. Missing timestamps fail closed. No current-time substitution or retroactive consent.

Validation: 57 focused unit/UI tests pass, TypeScript passes, and 11 real PostgreSQL integration tests pass against the dedicated synthetic analytics database with 68 migrations. Includes deduplication, rollback, pre-grant suppression, epoch rotation, strict transport acknowledgment and observed consent/export lock waits. PostHog transport was mocked. No legacy pre-19000 data upgrade fixture or full current build/suite/browser acceptance has been verified in this milestone.

PR75 stays draft. Remaining implementation: authoritative bid/award/roster/onboarding/payment hooks, HOA frozen-payer attribution, anonymous linkage and consented dashboard reconstruction. Hooks without authoritative timestamps intentionally suppress events. Live PostHog remains parked by user decision; Stripe acceptance remains dependent on provider sandbox onboarding. Next owner: engineering manager, continuing local reconstruction and broader acceptance before requesting release. No shared database migration, live export, main merge or deployment performed.

Production request — 2026-11-28: user authorizes this PR's production release. Current preview57b449b passed. Reconciled main789c7398 into branch, retaining shared-flow enrollment restart/callbacks and Stripe beta labels, plus both default-off environment sets. 68 focused enrollment/analytics checks and TypeScript pass. Production remains blocked by the documented community_roles_admin_portal migration checksum mismatch (see Stripe release checkpoint); original applied SQL or trustworthy change record required. No checksum override or production deployment attempted. Existing incomplete analytics acceptance remains explicit; live analytics stays disabled. Next owner: manager after migration provenance is available, plus remaining local acceptance gates.

## Production compatibility review — 2026-11-28

User authorized production release and separately approved read-only history/catalog audits. Shared history has34 finished known migrations;33 checksums match, with the sole historical community-role discrepancy documented below. Shared schema fingerprints exactly match an independent PostgreSQL17, UTF8, C.UTF-8 reference replaying the same34 canonical migrations: environment,6 relations,102 enum labels,82 columns,25 constraints,30 indexes,67 triggers and6 functions. Local rehearsals52 and68 independently applied18/34 pending migrations successfully. Only exact prefixes34 and68 are accepted by this release; the main52 subset is not a contiguous prefix of the combined PR75 migration set. Audit deployment DSdoinyuAZzT57r7UF69rCjGX512 stopped intentionally without publishing; no application records were read or changed.

Release verifier now recognizes only the exact historical community_roles_admin_portal recorded checksum ee7511303caf5a0d051d224ff5003fa68bbc1d0112a1ccab50f658215e435389 against canonical144e16280d5dfbceb1eeb6b2abe7c2c9fb0f3bfe279aa67f629f4847b0ce7d6e, conditional on the exact finished restore migration, full valid history and a complete exact schema/environment reference. Reference selection hashes sorted canonical migration-name/checksum pairs; unsupported prefixes fail. History, catalog and existing data guards share one repeatable-read READ ONLY transaction. No ledger rewrite, SQL replay, unconditional exception or guard removal. This verifies current compatibility; it does not recover historical SQL or prove historical backfill effects.

References can be reproduced by replaying canonical prefixes34/68 through migrationManifest, then collecting community-schema-catalog fingerprints on PostgreSQL17/C.UTF-8. The reference history digest is SHA256(JSON.stringify(sorted [name,canonicalChecksum] pairs)). Future migration prefixes or catalog changes require independently reviewed reference regeneration. Diagnostic branch vercel.json must never be merged; production retains bash scripts/vercel-build.sh and VERIFY_STRIPE_BETA_RELEASE=1.

Current release candidate baseline:3392 unit tests and TypeScript passed. Compatibility extension:35 focused guard tests passed; independent real-catalog verification and current-head preview gates recorded in final handoff. Analytics remains default-off and incomplete integrations remain in issue57; this is a disabled beta release, not acceptance of live analytics or Stripe financial flows.

Independent final compatibility verification: real PostgreSQL17 catalog checks pass for34 and68, intercepting only synthetic exact-prefix history records carrying the observed legacy checksum. All catalog/data queries ran against isolated references inside one read-only transaction. Altered constraint/trigger fingerprints reject and rollback.35/35 guard tests re-passed. Unsupported52 reference removed. Manager approved scoped change; shared migrations and production build remain deployment gates.

## Authoritative bid/award hooks — 2026-11-28

Branch `codex/analytics-authoritative-hooks` starts at released main333e853. Bid capture now uses the stored provider, original bid.createdAt and stable bid ID; revisions cannot substitute a later submittedAt. HOA and neighborhood awards use the persisted agreement actor, creation time and ID. Foreign-manager retries, missing actors and missing times suppress capture. Existing consent-epoch checks prevent retrospective collection. Analytics remains disabled by default; no schema or environment changes.

Acceptance for this bounded change: authoritative identity/time, stable retry identity, no capture before successful business authorization, consent/regrant suppression, and optional analytics outage isolation. Manager independently ran92 focused tests across five files, TypeScript and diff checks successfully. Independent helper/route review found no blocker. Historical draft-created bids may conservatively use an earlier creation timestamp; no historical backfill is attempted. Post-commit nonfinancial capture remains best effort.

Full issue stays open: roster/onboarding and financial hooks, anonymous linkage, dashboard and eventual live reconciliation remain. PostHog provisioning/export is parked by user decision. Next owner: engineering manager for PR/current-head checks, then remaining local integration. Stripe43 stays open and parked for provider sandbox onboarding followed by full service-payment verification. SMS53 remains parked.


## Payment outcome hooks — current implementation checkpoint

Active issue57 / PR85, branch `codex/analytics-authoritative-hooks`, integrates released main119e7 via local merge a62688c. Acceptance: verified owned sandbox payment outcomes; frozen original payer and community/request context; original persisted event time; stable economic milestone identity; enqueue/processed-marker atomicity; consent cutoff and epoch suppression; no PII or processor mutations from analytics.

The new finite and recurring hooks measure at most one success and one failure per economic payment/charge, rather than webhook deliveries or recovery attempts. Only exact `payment_intent.succeeded` and `payment_intent.payment_failed` events qualify; requires-action is not failure. Fresh processor ownership/state must agree. A delayed failure whose current intent has recovered is conservatively suppressed, never relabeled success. Earliest **persisted** matching platform-event time prevents known duplicate events from moving a milestone into a later consent epoch; this does not establish the time of a webhook that was never received. Missing/held/unowned context is suppressed. These counts are consented milestones, not an accounting or payment-attempt ledger.

Finite payments retain their existing financial reconciliation and notification transactions. A separate source-locked finalization transaction enqueues analytics and marks the inbox processed together; errors leave the inbox retryable without adding a processor mutation. Recurring outcomes share the existing source-locked financial observation transaction before its processed marker. An analytics database failure can therefore delay inbox completion (and roll back recurring local observation); existing idempotent reconciliation handles retry. The poller does not backfill analytics without a qualifying inbox event. Board awards now reuse the original actor/time helper.

Validation: manager passed 3,843 full regression tests before the final payment test additions, then 212 focused payment/worker/board/bidding tests including the new assertions. Direct Next production build and TypeScript pass. Existing 11 real PostgreSQL analytics lifecycle tests pass separately; new payment rollback/ordering tests use mocked transaction state and do not claim new PostgreSQL financial-lock coverage. Independent reviewer passed 24 new payment tests and found no source blocker; final recurring/worker integration review also found no blockers. No new schema, shared migration, live PostHog configuration or production deployment. Live setup remains parked by user choice; engineering owns remaining local hooks, anonymous linkage, dashboard and eventual consented Stripe/PostHog reconciliation. Issue57 remains open.
## Roster import milestone follow-up

The roster import route supplied no occurrence timestamp, so the consent-aware analytics queue correctly suppressed every `hoa_roster_imported` event. The follow-up captures only an actual committed row creation, using the persisted import audit identity/time and its original administrator/community context. Preview, duplicate-only/no-op and failed transactions produce no event. Capture precedes optional geocoding and remains best effort; optional analytics cannot turn a committed import into a reported import failure. No CSV content, address, unit label or resident information enters event properties.

This is independent of PR85's payment/bid/award hooks. It does not enable live analytics or complete the full funnel/dashboard/anonymous-linkage and live reconciliation gates. PostHog setup remains parked by the user's decision.

## Provider verification milestone

The administrator credential-review flow now captures `provider_verified` only after a committed review of a previously incomplete credential pair. It re-reads the exact saved profile version, requires both current approved matching documents and provider ownership/role, and uses the later persisted credential verification timestamp. Repeated capture of the same pair has the same event identity. Status-only changes, already-verified edits, failed transactions and stale/partial/expired evidence do not produce a milestone. Consent belongs to the provider, never the reviewing administrator. Properties contain only the provider role; no document, licence, insurance, email or review-note values are exported.

This remains best-effort postcommit measurement: a crash or intervening profile edit can omit a milestone. It does not reconstruct historical verification or imply account/payout activation. Live PostHog remains off/parked; other hooks, anonymous linkage, funnel dashboard and actual Stripe/PostHog reconciliation remain outstanding. No schema or environment change.

Validation: 4,020 combined regression tests pass; independent reviewer ran61 focused provider/analytics checks and found no blocker. TypeScript passed. Database transport and transactions are mocked in these tests; no real PostgreSQL review-to-event transaction or live PostHog delivery is claimed.
## Community analytics dashboard

Added a server-rendered admin-only community view for rolling30-day consented milestone counts. Current roster homes are explicitly separate from distinct people per stage; no cohort conversion rate is implied. Uninstrumented stages and disabled/unconfigured measurement show Unavailable, not zero. Stored events must match the selected community, current allowed consent/version/epoch, grant-time cutoff and bounded event time. Only grouped event counts and distinct-person counts leave SQL; no user identifiers/properties are serialized. The existing active-grant administrator page guard runs before any data lookup.

No PostHog provisioning/activation or schema changes. This partial dashboard does not complete remaining hooks, anonymous linkage, per-request bid comparisons, average savings or actual Stripe/PostHog reconciliation. Existing event indexes do not cover the JSON community/time filter; volume scaling needs an indexed query plan before broad rollout. Dashboard is a current-consent snapshot, not financial accounting or historical cohort measurement.

Validation includes actual PostgreSQL execution with transaction-local temporary synthetic tables in an owned loopback database, proving foreign-community, revoked/missing/wrong-version consent, old epochs, pregrant and future records are excluded. No shared database, real user rows or external analytics service involved.
## HOA onboarding milestone

The first committed administrator-created HOA profile emits `hoa_onboarding_started` using the saved profile ID and `createdAt`. This measures operational onboarding start, not invited-manager activation. The returned upsert ID must match this call's creation UUID; existing-profile edits and concurrent creation losers do not emit. Properties contain only community ID and administrator role; the acting administrator's current analytics consent applies, never consent inferred for a manager or resident.

Capture remains optional and postcommit: analytics failures cannot fail the profile write, but a process crash can omit the milestone. Disabled configuration, missing/revoked/outdated/later consent and invalid or future persisted timestamps suppress capture. No names, addresses or coordinates are included.

Verification: 104 focused analytics/roster/address/onboarding checks pass, including 14 new tests with the real enqueue/consent helper and mocked database transport. Independent manager source review and 28 onboarding/roster checks pass. These tests do not prove actual PostgreSQL upsert races or live PostHog delivery. No schema or configuration changes; live PostHog remains parked. This is partial #57 progress, not full funnel acceptance.
## Capped enrollment card milestone

`card_saved` now measures a newly persisted card binding after capped enrollment confirmation commits both the verified card and household participation. The event uses the stored card's `verifiedAt`, not the SetupIntent creation or retry time. Its internal identity is `enrollment:<billingConsentId>`; this billing-consent identity deduplicates the business milestone and is separate from the analytics consent epoch. Only the payer's current analytics grant authorizes measurement. Properties contain request/community IDs and homeowner role, never card brand, last four, processor IDs, unit ID or service text.

Identical confirmations and pre-existing card bindings do not emit again. Failed authorization/processor checks or transaction rollback do not capture. Capture is best effort after commit: analytics outages cannot fail successful enrollment, but a crash can omit the event and confirmation retries deliberately do not backfill it. This bounded hook does not instrument the separate exact-visit card flow and does not assert that enrollment-card bindings are unique physical cards.

Verification:165 focused domain/API/analytics checks, including15 new cases through the real consent/enqueue helper with mocked DB and Stripe transport; TypeScript passes. No live processor, PostgreSQL commit/race, signed-in Preview or PostHog delivery claim. No migrations, feature configuration or production release. Full #57 remains open and live PostHog setup stays parked.
## Resident joined milestone

Ordinary optional participation and capped card enrollment capture `joined` after a successful transition from nonjoined to joined commits. Same-state edits, declines and identical enrollment confirmations do not emit. Evidence comes directly from the returned participation row, not a later reread. The stored `updatedAt` is the transition time: the legacy `joinedAt` can predate a rejoin. Stored actor/request/response and valid timestamp are checked before the existing current-consent gate; only request/community IDs and homeowner role are captured.

Identity combines participation ID and persisted transition timestamp. Rejoins count as additional milestones, not additional unique residents; equal timestamp evidence deduplicates and same-millisecond transitions can coalesce. Capture is best effort after commit: crashes can omit milestones, and retries do not backfill earlier joins. This does not provide an atomic event history or end-to-end cohort conversion.

Verification:200 focused tests, including19 new real helper/consent tests through the ordinary path and3 capped-enrollment hook tests, with mocked database/Stripe transport. TypeScript passes. No actual processor, PostgreSQL race or live analytics evidence claimed. No migrations or configuration changes; live PostHog remains parked and #57 remains open.

Integration note: this independent main-based change and PR97 both return evidence from `confirmEnrollmentBilling`'s transaction. When combining, preserve both returned card evidence and participation evidence with the stored community ID, then execute both optional postcommit captures; re-run both suites. Do not drop either hook during conflict resolution.

## Integrated funnel follow-up (local, November 29)

Integration branch combines PRs93/95/96/97/98 without modifying those branches. Capped enrollment returns both persisted card and participation evidence; the two optional captures run only after the same successful transaction. `join_started` means a newly committed capped billing acceptance, using its original `acceptedAt`, not a Stripe setup retry. It can precede processor failure because the resident did start enrollment. Ordinary non-card joins have no separate start step.

`request_viewed` is an authenticated resident request card visible in the community workspace, observed by IntersectionObserver (25% visibility). Server derives community and role from current membership; observations deduplicate per account/request/UTC day, without cookies, local storage, tokens, URLs or anonymous identity. An absent or revoked analytics grant suppresses storage. This measures visible cards, not invitation delivery/open or an ordered cohort.

Dashboard activates the integrated viewed/start/card/join stages and lists up to100 requests by consented bid milestones with distinct providers. All aggregate queries filter current grant epoch/version/time. Operational roster homes remain a separate denominator; no invented conversion percentages. No authoritative solo-price baseline, application-submission marker or rebook source relationship currently exists. Those definitions and anonymous consent/linkage remain outstanding; the continuation below adds signed-in invitation, tier and ordered-cohort coverage. Live PostHog remains explicitly parked; no issue completion or live reconciliation claim.

Integration note: PR99 independently adds referral attribution inside capped enrollment confirmation. A future release composition must preserve its `afterFirstJoin` callback inside the actual nonjoined→joined business transaction AND this branch's returned card/participation evidence plus postcommit analytics captures. Neither feature replaces the other. The draft integration does not include PR99 or its migrations. Run both referral attribution and integrated analytics tests after resolving that collision.

## Tier, invitation and cohort continuation

`tier_unlocked` now represents a resident newly notified of a lower tier (not a global count of threshold changes). Existing atomic notification insertion returns evidence only when createMany.count=1, with the same explicit createdAt persisted in that row. Capped HOA, ordinary HOA and neighborhood callers capture after commit. Recipient consent independently gates each event; duplicates/unchanged prices/rollbacks produce no new evidence. No price, email or notification text is exported.

`invite_opened` measures only a signed-in existing homeowner opening a visible usable invitation landing page. Server rendering/prefetch alone does not capture. Same-origin POST and separate telemetry quota precede verified Clerk primary-email matching to the pending, nonrevoked, unexpired invitation in an active HOA. Only community/role properties are exported; raw invitation identity remains server-side dedup input. Anonymous and newly registering visitors with no prior account consent are omitted, never retroactively identified.

The ordered cohort is this explicit signed-in invitation subset within the same rolling 30-day window: invite open → visible request → joined → paid. All stages require current homeowner consent epoch/version/grant time, same account/community, and same request from view onward, in timestamp order. Roster and invitation delivery counts are not its denominator; rebooking remains unavailable. Actual PostgreSQL fixtures verify order, cross-request exclusion, homeowner role, revoked consent and regrant suppression. This is local implementation, not complete issue acceptance or live reconciliation.

## Anonymous browser consent and explicit account linkage (draft; not released)

Branch `codex/analytics-anonymous-consent` is stacked on PR100. Its Git deployment is disabled before push: the new migration must not run against the shared Preview/Production database without a separate release review.

- No analytics cookie or observation before explicit browser opt-in. The cookie is a random HttpOnly/SameSite bearer; only its SHA-256 hash is stored. Local observations are limited to currently usable public request pages and resident invitation pages, with server-derived identities and database timestamps. At most 100 observations per consent epoch.
- Anonymous events remain local. Signing in and ordinary account consent do not link them. A separate explicit action requires a verified homeowner identity and current account consent. Invitation history is copied only for the matching verified recipient. The source can bind to one account and account-consent epoch only; its bearer is consumed, and collection stops after linking.
- Original visit times are preserved. A unique immutable source reference is the only exception to the existing account-grant lower bound. SQL guards, all three dashboard queries and export verify source scope, exact owner/epochs, current consent, time bounds and expiry. Ordinary authenticated event rules remain unchanged.
- Browser and authenticated linked-source withdrawal delete local observations and their local destination copies, including delivered local rows. Already exported PostHog data cannot be unsent by this operation. Existing account revocation prevents further use; regrant cannot revive old source bindings.
- Source eligibility expires after 30 days even after linking. Queries and export reject expired provenance immediately. The existing authenticated outbox worker physically removes expired sources in bounded batches even when analytics export is disabled. Physical deletion depends on successful worker execution; no new external schedule is provisioned.
- Lock order is account user → account consent → anonymous source → destination. Token-only withdrawal reads owner then rechecks under locks, retrying a concurrent link without reversing lock order. Database timestamps avoid application/database clock skew.

Live PostHog remains explicitly parked. This does not complete #57: provider application submission, rebooking and authoritative solo-price definitions remain pending, as does live ingestion acceptance. Local synthetic processor mocks are not evidence of a real PostHog delivery.

Release composition: preserve PR100's enrollment evidence alongside PR99's referral transaction callback. The anonymous migration adds separate models and source provenance; composing it with PR99 requires a fresh combined migration/catalog audit and upgrade rehearsal rather than reusing either branch's migration count/hash. No migration approval, shared database change, merge or production deployment is implied by this draft.

## Combined local candidate with referral credits and sharing previews

`codex/six-issue-integration` combines PR94 (social preview), PR99 (referral credits), PR100 (analytics integration) and PR101 (anonymous linkage), preserving the original PR branches. The capped-enrollment conflict retains the referral `afterFirstJoin` callback inside the same business transaction and returns persisted card, participation and tier-notification evidence for analytics only after commit. A failed callback emits no analytics; an already-joined retry does not reattribute or remeasure. Combined tests cover these boundaries.

All79 migrations were rehearsed both from an empty owned database and as a populated72→79 upgrade. Normalized resulting schemas match; existing finite/recurring payment, refund, invoice-line and HOA snapshots remain unchanged. Published migration bytes are preserved, including inherited whitespace. This local rehearsal does not authorize a shared-database release. Git deployment is disabled for the integration branch. Original PRs remain open until a resolving merge is confirmed; live PostHog and other external acceptance remain parked.

Release79 catalog handoff: exact manifest digest `8861c2c52c3c1cc3e699a4a84f4fb15e0218282a5ca94a26cef95b4619f16368` has an added reference derived independently from both owned79 rehearsal catalogs. Earlier references remain byte-equivalent as JSON values. The verifier now also requires this reference for an exact canonical79 history, while preserving prior legacy and transition rules.115 release-guard tests and TypeScript pass. The catalog scope remains the historical six community tables and associated objects: it is not a full production drift audit of the new referral/anonymous schema. Their migration bytes and constraints were verified by local rehearsal. Full read-only postflight on the SQL-applied rehearsal fixtures stops because they have no Prisma history table; production pre/postflight remains the authoritative history check.
