# Issue 50 — service quality (remaining acceptance gates)

The intake milestone has since gained private evidence, frozen-payer payment linkage, sandbox refund/reversal execution, transfer holds, no-charge redo scheduling and provider quality metrics. Issue #50 remains open until the remaining acceptance gates below pass.

## Available behind SERVICE_QUALITY_INTAKE=1

Completed HOA visit cards show Report a problem. A current resident may report within 72 hours, checked using the database wall clock after locking the visit and membership. One visit has one claim; concurrent retries return the original owned claim. A different unit, removed/re-added resident, changed membership after completion, or future completion timestamp is rejected. Membership changes that are otherwise harmless may conservatively require contacting support; frozen payer integration from #43 remains necessary before financial actions.

The transaction creates an existing SupportTicket with category service_quality, its first message/event, a separate claim and resident/provider in-app notifications. Providers use /app/provider/quality and can read only their own claim's first resident description, reason and status, not internal support notes or other residents' details. Their response is immutable and appended to support as an internal note. The resident form explicitly says its description is shared with the provider.

Administrators use /app/admin/quality to open the support ticket and record a redo_pending or refund_pending intent. The active admin allowlist is rechecked under a transaction lock. These actions never close the ticket, create a redo visit, call Stripe, move funds or claim that a refund executed. Appending a response or resolution updates support activity/concurrency timestamps and records a timeline event atomically.

## Private evidence

After reporting, the resident may attach up to eight JPEG/PNG/WebP photos of at most 4 MiB each within the same 72-hour completion window, while the claim remains reported. The existing image normalizer strips metadata and rejects malformed/oversized files. Evidence uses the explicitly configured private visit-photo store (VISIT_PHOTO_BLOB_READ_WRITE_TOKEN or VISIT_PHOTO_BLOB_STORE_ID), never a fallback public store. A separate ServiceQualityPhoto table prevents public MediaAsset/marketing routes from exposing claim photos.

Only the original reporting resident with current access, assigned active provider, or verified nonstaff active administrator can read. Managers and other residents are denied. Uploads recheck access and the eight-photo cap under a claim lock after network transport; failed attachments delete only their own generated object. Download access is rechecked after private Blob transport and all responses, including denials, use private/no-store and nosniff headers.

## Provider quality review signals

The admin quality page shows a bounded 30-day completed-visit cohort and its claim rate. Both counts use visit completion time, preventing a mixed ticket-date denominator. The default review signal is strictly above 20% with at least five completed visits, configurable through SERVICE_QUALITY_FLAG_RATE_BPS and SERVICE_QUALITY_FLAG_MIN_VISITS. This is informational only and never suspends accounts or holds funds automatically.

## Current execution and remaining acceptance gates

The owner-only execution workflow now binds claims to the original financial payer and routes finite and recurring refunds through their existing durable reservation, processor and reconciliation flows. Redos create a separate zero-price visit. A claim resolves only after the refund/reversal ledger succeeds or the redo is completed. The earlier intake descriptions above describe the initial pending-intent step, not the full execution workflow now present.

The refund retry fix restores the persisted operation identity and approved amount when the admin page reloads, including recurring refunds. This is a retry UI correction, not evidence of a live Stripe refund.

Remaining gates:

- Finite agreements at the 104-occurrence boundary cannot append a redo under the current sequence constraint. A separately reviewed schema/workflow fix and real PostgreSQL regression are needed.
- Gated guarantee copy is present on public request pages; homepage and resident placements remain missing. Do not enable a financial promise before remedy execution is verified.
- Signed-in resident/provider/admin flow, private evidence, and actual sandbox refund plus provider-transfer reversal require end-to-end verification.
- Any required shared database rollout and release checks remain separate from local tests. Keep the issue open until all gates and the resolving merge are confirmed.

This retry change performs no shared database migration, real refund, feature enablement or production deployment.

## Validation

Run npm run typecheck, npx vitest run tests/service-quality.test.ts tests/service-quality-ui.test.tsx tests/service-quality-photos.test.ts and direct npx next build (npm run build runs migrations).

For PostgreSQL, create a disposable owned loopback database named quality_test with role quality_test and pass TEST_DATABASE_URL explicitly. Apply all repository migrations to that empty database, then run npx vitest run --config tests/postgres/service-quality.config.mts. It validates real workflow-created completed visits, concurrent claim retries, ticket/notification atomicity, provider replies, pending-only resolution and removed/re-added membership and concurrent private photo limits. Tests never use application environment files or deliver email/Blob requests.

## Public placement follow-up

The homepage and residents page now include the existing server-rendered guarantee when both SERVICE_QUALITY_GUARANTEE=1 and SERVICE_QUALITY_INTAKE=1 are configured. Shared request placement uses the same release gate. Neither flag is enabled by this change; intake or sandbox payments alone never publish the promise. Provider marketing remains unchanged. Resident planned-policy copy must not contradict an enabled guarantee.

This fulfills the local placement gap only. The old intake-only remaining-work list is historical: payment linkage, private evidence, sandbox refund/reversal, holds and redo scheduling are now implemented, with PR87 separately correcting refund retries. The finite104-occurrence redo limit and signed-in/private-evidence/actual sandbox remedy acceptance remain open. Keep public enablement parked until operational acceptance and release review pass.
## Finite redo boundary follow-up

A full 104-occurrence finite agreement could not append its no-charge redo. The application now marks every quality-redo occurrence with its original visit. A forward migration extends the existing audited redo guard to finite originals, retaining its historical `recurringRedoOfVisitId` name for compatibility. Ordinary unmarked finite occurrences still cannot exceed104. A marked occurrence must belong to the same agreement, reference completed original service with an open redo claim, and contain exactly its unique zero-price child; existing billing exclusions and immutable identity guards remain.

Git deployments are disabled for codex/finite-guarantee-redo because Preview shares the production database. This change requires a reviewed shared migration rollout and deployment-preflight manifest update before release. No shared migration, flag enablement or production action is performed by this branch. PR87 and PR90 address separate retry/copy gaps; the full issue stays open for resolving merges and signed-in/private-evidence/actual Stripe remedy acceptance.
