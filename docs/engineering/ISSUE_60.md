# Issue 60 — Board review and approval

Issue: https://github.com/Lance-Dsilva/Bidbundle/issues/60

This change is stacked on issue 59 / PR 71. It adds `/app/board` for community-scoped board review; it does not resume the Flutter program.

## Behavior and acceptance

- Managers invite board members using an exact verified email. `hoa_board` is an invitation role backed by a separate `CommunityBoardMember` record. Acceptance preserves existing global roles, profiles and resident memberships. Board membership grants no operational HOA team/settings permissions. Revocation is immediate; a new invitation is required to reactivate membership.
- The manager chooses `manager_only`, `board_majority`, `board_quorum_n` or `board_unanimous`. Majority means more than half of the complete active electorate. The N rule is explicitly presented as **At least N approvals on the same proposal**; it is not a majority of a minimum-turnout group. No empty electorate or missing/zero threshold can approve a bid.
- A review freezes its policy version, verified electorate and shortlisted proposal versions. Board members see named providers, tier prices, whole-job total, inclusions/exclusions, ratings, captured provider profile, credential status, insurance and dates. Historical credential labels say they reflect the opening snapshot; an award always rechecks current credentials.
- Approve/reject ballots may include an explanation and are final within a review. Private discussion is append-only. Policy, membership or bid changes make an open review stale; managers cancel and reopen it. Cancellation preserves history.
- The manager explicitly confirms an award after the required affirmative votes, including after the voting deadline. All existing award entry points and SQL bid-accept/agreement-insert paths enforce the rule. Existing eligibility, approved documents, insurance, participant locks and exact quote-version checks remain in force. Winning-provider approval, recorded result and board notification are atomic with the existing award transaction; existing provider winner/loser notices remain in use.
- PDF minutes include the selected review's comparison, electorate, vote record and private discussion. Bundled OFL fonts support Latin/Greek/Cyrillic/CJK without machine-local fonts. Long content paginates. Unsupported glyphs or export limits fail explicitly instead of silently producing corrupt or incomplete official minutes. The page shows at most 200 comments; export fetches the complete selected discussion up to 1000 messages / 100 pages, otherwise returns an actionable error.
- Credential downloads require current board/manager access and an exact request → review → shortlisted provider → current private document relationship. No Blob path/URL, account email, address or general provider-review authority is exposed.

## Notifications and worker

Opening and confirming a review produce deduplicated private in-app notifications. A durable reminder becomes due at deadline minus 24 hours when the review opens more than 24 hours ahead. Delivery uses the existing authenticated outbox/reminder worker. Its processing transaction rechecks active access, current review, remaining votes and deadline. Changed/cancelled/fully-voted reviews are skipped; infrastructure failures retry. Actual delivery follows the next successful worker invocation, rather than an exact wall-clock guarantee. This change does not alter the scheduler or claim it has been verified live.

Notifications link directly to the selected community/request. No new mail, SMS, analytics or external account is provisioned by this change.

## Deployment boundary

Migration `20261111040000_board_review` is additive: six new tables, the board invitation role, constraints and authoritative triggers. Existing rows are not backfilled or deleted. The board default is manager-only; existing manager-only and neighborhood flows retain their current contract.

Preview currently shares a production database. Both issue-59 and issue-60 branch auto-deployments are explicitly disabled in `vercel.json` because the repository build command applies migrations. Do not enable branch deployment, run the migration against shared resources or merge/deploy this release before review and applicable authorization. Release issue 59 before this stacked change (or review their combined migration sequence).

No new secret names are introduced. Live validation needs the existing Clerk invitation/authentication configuration, database, private provider-document Blob configuration and authenticated outbox worker. Local synthetic fixtures do not prove live invitation delivery, private Blob access or a signed-in cross-role production flow.

## Verification

Use `npm test` and `npm run typecheck`. For compilation without database side effects use `npx next build`, not `npm run build` (which runs migrations).

The independent PostgreSQL suite is `npx vitest run --config tests/postgres/board-review.config.mts`. It requires `TEST_DATABASE_URL` pointing to a newly created owned loopback test database with all migrations applied. Never run destructive fixtures or manually drain the global outbox against shared Preview/production.

The sanitized local checkpoint records the final test/build counts and branch/PR. Verification includes database lock races, direct SQL award bypasses, immutable ballot/audit records, role preservation, current credentials and electorate, canceled/outdated reminders, private download boundaries, Unicode/PDF pagination and failed-comment retention. All database tests use a disposable local database; external delivery is substituted.

Verified on the final implementation: 2,684/2,684 repository unit tests (including 86 board checks), 36/36 actual PostgreSQL integration tests, TypeScript and direct Next.js production build. Font tracing includes both bundled fonts and their licenses. Independent source review passed after fixes. Synthetic component views had no horizontal overflow at 320, 390 and 1280 CSS pixels; desktop and mobile screenshots were captured. Browser interaction completion was blocked by the test browser's native confirmation dialog, so no completed browser vote/award flow is claimed. Live cross-account Clerk/Blob/notification verification remains a release gate.

## Current-main recovery — 2026-11-28

Integrated main333e853 into the existing board branch, including all current payment, recurring, analytics and price-ladder behavior. This candidate includes the vendor-sourcing dependency from PR71. Both original migration files are unchanged; no shared database was accessed. Branch Git deployments remain disabled.

Found and repaired a migration-order defect: vendor sourcing replaced the bid-write function and removed newer ladder safeguards on an existing-main upgrade; sorted fresh installs instead lost vendor invitation safeguards. Forward migration20261128000000_restore_vendor_ladder_bid_guards restores their exact union. Original SQL and migration history remain unchanged.

Release preflight permits only the exact main68 history (digest7a092b65bbf77ce6a17023144c4ca7ccf167721bb35332e77360326a83ee8d87) to the exact71 manifest (digestce08106e1458374c5a53dda19cbf73abbf56d489f3b8460696167af264a34235), with all three pending migration checksums pinned. Other missing predecessors, partial transitions, checksum changes, schema drift and incompatible financial/configuration state still fail. Canonical and observed legacy history both require the approved catalog during this transition. This is a narrowly reviewed transition, not permission to override ledger history.

Verification: integrated full suite3792/3792, focused integration450/450, direct Next production build and TypeScript passed. Final release-guard tests101/101 and real PostgreSQL board tests40/40 passed. New database tests prove restricted payouts cannot be bypassed by board approval, missing votes cannot be bypassed by active payouts, invitation identity cannot change, and a board-approved committed ladder retains exact price and allocation totals. Independent source/SQL/guard review found no blockers.

On owned PostgreSQL17/C.UTF-8 databases, fresh71 and main68 followed by the three pending migrations produce identical complete schema-only dumps (excluding dump session markers), as well as identical eight-category catalog fingerprints. Replayed main68 matches the previously approved reference. Real-catalog preflight passed canonical68 and legacy68, rejected an added synthetic Community constraint, and passed repaired legacy71. History rows in that guard harness were synthetic; no shared history was queried or rewritten.

Release and full issue acceptance remain pending: specifically authorized shared migration/release, controlled authenticated invitation/board voting/award flow, private Blob download and real notification verification. Vendor sending prerequisites remain separately parked; no outreach, live payment or analytics activation is authorized by this recovery. Manager owns the PR handoff and next controlled validation; the human owns release approval/access when required. Issue60 remains open.
