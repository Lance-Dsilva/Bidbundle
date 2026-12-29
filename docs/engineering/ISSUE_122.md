# Issue #122: Pool care on the shared template format

## Owner decisions (2026-12-08)

- Residents join **after** the manager picks a provider. There is no interest stage before bidding.
- Service **starts even with 1–2 homes**, at the 3–5 home price.
- Residents can **cancel any time**. This replaces the 30-day notice in the recurring billing rules (#56), so it needs Lance's review in part 3.
- There are no real customers yet. Existing v1 pool requests are test data and keep the old path.

## Plan (three PRs, behind `SERVICE_TEMPLATE_REQUESTS=1`, off by default)

1. **This PR: requests, rate-card bids and award.**
2. **Residents join.** A resident answers pool size and spa once, sees the price for the current tier plus Bundleen's fee (#137), and joins. Nothing is charged. This needs a new enrollment table, because `HoaRequestParticipation` rejects joins after the request is locked. The pricing must treat 1–2 homes as the 3–5 tier (owner decision above; `neighborTierFor` refuses under 3 today).
3. **Monthly billing.** Monthly charges at the current tier price (#130), with cancel any time. Builds on #148 and #56, with Lance.

## This PR

- **Request.** A manager creates an optional request with `serviceTemplateKey`. The server copies the template from the catalog (never from the browser), stores a snapshot and its sha256 hash (canonical, sorted keys), and sets the cadence label. Template requests have:
  - one placeholder occurrence (they run until cancelled);
  - no enrollment window and no home limits.

  Publishing goes **draft → open for bids** with a bidding deadline. Providers are notified, and residents are told they can join once a provider is chosen.
- **Bid.** A provider submits `pricingBasis: "rate_card"` with one price per group size plus a price per option, checked against the request's frozen template (`parseRateCard`).
  - The bid row stores the 3–5 home price as `amountCents`/`perHomeCents`. That is a per-home price, never a whole-job total.
  - The bid's scope, exclusions and cadence come from the template, so every provider quotes the same work.
  - Each bid version stores its card in `ServiceBidRateCard`. A revision needs the version it was read at, as with v1 pool quotes.
- **Award.** The manager confirms the exact bid version.
  - The agreement has no homes, visits or end date yet, and `pricingBasis = rate_card`.
  - The template and card are frozen in `ServiceAgreementRateCard`.
- **Display.** Bids include a labelled `rateCardSummary` built on the server from the frozen template. `BidPrice` lists each group size and option price and never calls it a whole-job total.

## Database (`20261208000000_rate_card_pricing_basis`, `20261208000100_service_template_requests`)

- The enum value `rate_card` is in its own migration, because PostgreSQL cannot use a new enum value in the transaction that adds it.
- `HoaServiceRequest_service_template_shape` (CHECK): the key, snapshot and hash are set together. The snapshot's key and category match, and the hash is 64 hex characters. The request is `optional_group`, has no v1 `poolTemplate`, has no capped enrollment and never enters `collecting_interest`. The second branch is wrapped in `COALESCE(..., false)`, because a CHECK that evaluates to NULL passes. A test caught this.
- **Template fixed at creation.** The template fields cannot change after creation, and a template request cannot get a price ladder.
- **`ServiceBidRateCard`** (append only):
  - The card must match the exact current bid version, its request's template key and hash, and `perHomeCents = amountCents` = the 3–5 tier.
  - Tier prices are whole cents from 1 to 50,000,000 and never rise. Option prices are checked by the application against the template.
- **Checked at commit.** A template request takes only rate-card bids, and every submitted or accepted version has its card. No other request takes rate-card bids.
- **`ServiceAgreementRateCard`** (immutable): it must equal the accepted bid version's card and the request's snapshot, on a `rate_card` agreement with 0 locked homes. At commit, a template award must have it.
- **`bundleen_validate_service_bid_mutation`** is replaced with its exact current body plus one branch: an accepted bid may be `rate_card` when its card for that version exists. The diff against the previous definition is that branch only. Whole-job, per-home, ladder and v1 pool rules are unchanged.

`tests/postgres/service-template-requests.sql` checks all of this on a disposable database: 31 cases, including the unchanged whole-job and per-home rules, and the full award order (request, winning and losing bids, agreement, frozen card, board finalization) in one transaction. Only the provider-credential trigger is switched off, because it needs uploaded licence and insurance documents.

## Review follow-ups in this PR

- **Flag:** turning `SERVICE_TEMPLATE_REQUESTS` off pauses every template request at publish, bid and award (409), not just creation.
- **Ending the service:** an awarded template service cannot be marked complete (409). It runs until cancelled; part 3 defines how it ends.
- **Rate-card prices are never shown or added up as totals:**
  - the manager's agreement line reads "Rate card: $X per home at 3–5 homes, before options";
  - the provider's pending total leaves rate cards out;
  - the AI bid tool labels the amount;
  - rate-card bids stay out of board rounds (and so out of board minutes) until the board screen shows rate cards.
- **Database:** template requests carry no enrollment window or home limits.
- **Price ladder:** a price ladder on a template request is refused in the app (409) as well as in the database.
- **Bid input:** rate-card bids cannot send their own scope, exclusions or cadence.

## Forms (follow-up PR, stacked on part 1)

- **Manager:** for an optional request in a category with a standard service, the create form offers "Use Bundleen's standard …". Choosing it:
  - hides the enrollment deadline, minimum homes, visit count and the v1 pool fields;
  - shows what the service includes and excludes, and its frequency;
  - requires a bidding deadline to publish;
  - sends only `serviceTemplateKey`, because the server copies the terms from its catalog.

  The page passes the templates only when `SERVICE_TEMPLATE_REQUESTS=1`. Request cards say "Standard service · … · residents join after you choose a provider". Rate-card bids can be accepted, and the award dialog says no visits are created until residents join.
- **Provider:** a request with a template shows `RateCardForm`:
  - one price per group size, plus an extra price per option, in the template's price unit;
  - the template's scope for reference;
  - an optional earliest start and a required expiry.

  It refuses prices that rise for a larger group and missing option prices. A revision is prefilled with the current card and sends the version it was read at.
- **Validation:** a standard-service request needs a bidding deadline to publish and must not carry an enrollment window or home limits.
- **Data:** requests and provider feed items carry `serviceTemplate`, a display summary built on the server from the request's frozen snapshot (`src/lib/service-templates/display.ts`).
- **Award dialog:** accepts rate-card bids. It is disabled if the card changes after it opens, and says each home pays the provider's price for the current group size plus any options and Bundleen's fee.
- **Provider job card:** for a standard service it shows the service and frequency, and that residents join after a provider is chosen, instead of placeholder homes, budget and visit counts.
- **Fee wording:** for providers, the wording says only that Bundleen's fee is added to each resident's share and shown before anyone joins. It doesn't depend on whether #147–#149 have merged.
- **Invited vendors:** the invited-vendor proposal page (`VendorBidProposal`) and its invitations still use the v1 pool flow, so invitations for standard services come later.

## Part 2: residents join (follow-up PR, stacked on the forms PR)

Residents join **after** a provider is picked, answer the service's price questions once (pool size, spa), see their all-in price, and join or cancel. **Nothing is charged**: monthly billing is part 3.

- **Price** (`src/lib/service-templates/resident-quote.ts`): the provider's rate-card price for the group size, plus the resident's options, plus Bundleen's fee on top (#137 `priceCharge`). A home that has not joined is priced as one more home. A group of 1–2 homes pays the 3–5 home price, because service starts anyway (owner decision).
- **Server** (`src/lib/server/service-template-enrollment.ts`, `GET/POST/DELETE /api/hoa/requests/[requestId]/service-enrollment`):
  - only an active resident of the request's HOA with a unit, after an active rate-card agreement exists, while the request is awarded, scheduled or in progress, with the flag on. Residency is checked before anything is locked, and a non-resident gets the same "Service not found" as for a request that does not exist;
  - `quote` prices answers; `join` takes the answers and the total the resident saw, locks the agreement row, and refuses with 409 if the home already joined or the price changed;
  - `DELETE` cancels any time; only the resident who joined can cancel. Another resident of the same home sees that the home joined (`joinedByYou: false`) and no leave button.
- **Database** (`20261208000200_service_template_enrollments`): `ServiceTemplateEnrollment`, one active row per home per agreement. A guard trigger re-checks every join: active rate-card agreement, matching template hash, active membership of the payer for that unit, and answers valid for the frozen template. Rows can only move from active to cancelled. Direct deletes and TRUNCATE are refused; deletes fired by another trigger or by a foreign-key cascade (membership or account deletion) pass, so part 3 should decide whether billing history needs `RESTRICT` there instead. When a membership stops being active or moves to another home, a trigger on `CommunityMembership` cancels its enrollments, so a former resident no longer counts toward the group, cannot be billed, and does not block the next resident of that home. `tests/postgres/service-template-requests.sql`: 52 checks.
- **UI** (`ServiceEnrollmentCard` in the resident workspace): radios per question, a price showing provider + fee only when it was priced for the answers on screen (otherwise "Updating your price…" and Join disabled), "Join at $X" sending that exact total, a two-step "Leave this service", and "Nothing is charged now. You can leave any time." Before a provider is picked, a template request says residents can join after the HOA picks a provider.
- **Preflight:** `scripts/preflight.sh` flags `TRUNCATE` in added migration lines; here it matches `BEFORE TRUNCATE` on the guard trigger, which blocks truncation rather than doing it. The same pattern is in earlier migrations.
- **Open for part 3:** enrollments stay active when a request completes or is cancelled (residents see "This service has ended."); billing must close them when the agreement or request ends before it reads them. Cancel any time replaces the 30-day notice in #56's recurring rules, which needs Lance's sign-off; monthly charges, saved cards, and turning enrollments into visits.

## Part 3: monthly billing (switched off)

Standard services bill through the recurring billing already built for #56, using the provider's rate card instead of one fixed price. Everything here needs `RECURRING_PLANS=1`, which stays off, and which the release check refuses in Stripe live mode. No flag changes in this PR.

**Owner decisions:** cancelling takes effect at once; pool care and gardening use the existing monthly billing; a price change applies from the next month.

- **First service date:** the awarded provider sets it at `/app/recurring-plans`, at least 14 days ahead, once. Its weekday is the weekly route day. The rate card is already accepted, so there is no second approval. Managers no longer see the fixed-price proposal on a rate-card agreement, and the server refuses it.
- **Card:** a resident who joined then sees the month's price, accepts a monthly maximum and saves a card. Nothing is charged at that point. The consent token covers the home, start date, maximum and fee rule.
- **Group size:** homes **with a saved card** are counted once per month, 7 days before the month (7 days before the first visit in the first month). A home that joined without a card does not count, so a provider is never paid a large-group price for fewer billed homes. The counted price holds all month, for homes that start mid-month too.
- **Price rises:** residents get a notice 7 days ahead. If a month is counted late, its price cannot rise. No price goes above the 3–5 home price.
- **Visits:** pool care splits the month's price over its route days, so a five-visit month costs the same. Per-visit services (gardening, pest control) charge the per-visit price on the route days of the frequency each home chose. A monthly home keeps its week of the month; a start in a fifth week moves to the fourth.
- **Cancel:** leaving the service, or a membership ending, stops billing in the database: visits from that day on are cancelled, except one the provider has started. Completed visits are billed at month end. There is no pause; a home can join again.
- **Provider ends the service:** still 30 days' notice. No new homes join meanwhile, and enrollments close on the last day.
- **Database** (`20261229000000_rate_card_monthly_billing`): `RecurringPlan.pricingSource`, `RecurringSubscription.enrollmentId`, the insert-only `RecurringPlanMonth`, and rate-card branches in the plan, subscription and visit guards. The guards recompute the group size, price and maximum themselves. Fixed-price plans keep their rules.
- **Tests:** `tests/postgres/rate-card-billing.postgres.ts` runs months of billing on a disposable database with a moved clock, up to the prepared charge. Stripe is replaced in that test, so a real Stripe test-mode run is still needed before anyone turns this on.

**Not built here:** pausing visits after a failed payment (#140).

## Not in this PR

- **Board review:** rate-card bids are kept out of board rounds for now, so an HOA with a board approval policy cannot award a template service until the board screen shows rate cards (UI follow-up). When they are added, a board approves a bid version and that version's card is frozen, so the approval covers exactly that card.
- **Proof per visit:** before and after photos plus chlorine and pH readings (#122 acceptance) come with visits, in part 3 or a #54 follow-up.
- **Domain tests with a real database:** the `hoa-market` request, publish, bid and award paths need Prisma-backed tests (round-trip hash check, revisions, withdraw and resubmit, invited vendors, and the v1, compulsory, neighbourhood, ladder and vendor award regressions). The Prisma client cannot be generated in the environment this was written in.
- **Merge order:** after #150, #147 and #148 (whose migration sorts earlier), each with its approved schema reference. Part 2 also needs #147 (fee pricing), which its branch merges in.
- **`provider-bid-invitations.ts`** still hard-codes v1 pool invitations; template invitations come with the provider UI.
- **Release gate:** with `VERIFY_STRIPE_BETA_RELEASE=1`, a legacy production history needs an approved schema reference that includes these migrations before merge. `tests/stripe-beta-release.test.ts` pins this behaviour.

## The price shown matches the bill

Once the provider has set the first service date, the headline price on the service card counts homes with a saved card, or the month's final count, as the bill does. Before, it counted every joined home and could show a lower price than the bill. Until that date nothing is billed and it still counts joined homes.
