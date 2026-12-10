# Issue #137: Bundleen fee added on top of the provider price

## Owner decision

- Residents pay provider price + Bundleen fee + sales tax (if any). The provider is paid 100% of their rate-card price.
- Fee: 10% of the provider price, minimum $2.00 per charge. Round to the nearest cent, half up.
- Card processing is absorbed by Bundleen and is never shown as a separate line.
- HOA revenue share: default 0, capped at 2%, paid out of the Bundleen fee (stored as 2% of the resident total, about 2.2% of the provider price).
- All current users are test users, so existing test payments and consents do not need to be migrated.

## Delivery plan (three PRs)

1. **PR 1 (this one): pure pricing and config. Nothing calls it yet.**
   - `src/lib/resident-price.ts`: `bundleenFeeCents`, `priceCharge`, `allocateFeeAcrossLines`. Integer cents; BigInt for products.
   - `src/lib/server/fee-config.ts`: `readFeeConfig()` reads `BUNDLEEN_FEE_BPS` (default 1000, max 1000 in PR 2, matching the stored recurring-charge rule) and `BUNDLEEN_FEE_MIN_CENTS` (default 200, max 1000). An invalid value throws `FeeConfigError` (status 503); there is no silent fallback.
   - Behaviour in production is unchanged.
2. **PR 2: charge paths switch to fee-on-top in one change (done).**
   - Single visits, capped enrollments and recurring charges all charge provider price + Bundleen fee. The provider amount on every payment row is the provider's full price. `PLATFORM_FEE_BPS` is retired and ignored.
   - Pure amounts: `src/lib/fee-on-top-amounts.ts` (`visitChargeAmounts`, `recurringChargeLines`, `maximumWithPerChargeFees`, `recurringMonthlyMaximumWithFee`, `feeTermsFingerprint`). For recurring charges the fee and its $2.00 minimum are worked out once per charge and spread across the visit lines.
   - Consent binds the fee rule, and the resident sees all-in amounts before accepting:
     - Exact-price visits: terms `completed-visit-charge-v2;<fee settings>`. The consent card shows each visit as all-in = service + Bundleen fee.
     - Capped enrollment: terms `capped-completed-visit-v2;<fee settings>`. The consent shows `maximumTotalCents`, the maximum with each visit's fee.
     - Single-visit and enrollment charges use the fee settings saved in the consent (`feeConfigFromTerms`), never the current setting. A later fee change only affects consents accepted after it.
     - Recurring: the database pins the version, so the fee settings go into the consent token. The offer shows `monthlyMaximumWithFeeCents`: for per-visit billing, the largest all-in total over every possible number of visits in a month, since fewer, larger charges can cost more. Each charge is also refused (409) if the month's all-in total would exceed it. Offers return `feeBps` and `feeMinCents`, and the consent text is rendered from them. Charges recompute the token with the current setting, so changing `BUNDLEEN_FEE_*` stops existing recurring subscriptions (409) until they re-enroll. **Owner accepted this (2026-12-07): there are no real customers yet.** Recurring payments are behind `RECURRING_TEST_PAYMENTS`, which is off.
     - Pre-#137 (v1) consents cannot start a new charge. A capped-enrollment payment row that already exists can still be confirmed or recovered under the terms it was created with.
   - `FeeConfigError` becomes `HoaWorkflowError` 503 via `src/lib/server/charge-fee-config.ts`.
   - Referral credit is capped at the charge's fee (`reserveReferralCredit(..., maxCreditCents)`).
   - HOA share: setting capped at 200 bps. A community already stored above 200 bps (allowed before) gets a clear 409 on every charge until its rate is lowered. Owner accepted this (2026-12-07): only test communities exist.
     The database computes it as `floor(resident total x bps / 10000)`, so at 2% it is about 2.2% of the provider price and always inside the fee.
   - Resident savings compare the provider price with the guaranteed price. The fee is separate.
   - `BUNDLEEN_FEE_BPS` max is 1000, matching the stored recurring-charge rule.
   - Migration `20261207000000_fee_on_top_charges` (additive review required, runs on production at merge):
     - single-visit rule `fee x 10 <= amount` becomes `fee <= amount`, so the $2 minimum works on small visits;
     - enrollment, HOA-savings and recurring guards compare the visit price with `providerAmountCents` / `providerCents` instead of the resident total;
     - recurring lines no longer require `fee = floor(gross x feeBps)` per line (charge-level sums are still enforced);
     - enrollment consent also accepts the v2 terms.
     Old enrollment payment rows still pass on later status updates.
   - **Release gate:** with `VERIFY_STRIPE_BETA_RELEASE=1`, a legacy production history needs an approved schema reference for the 81-migration history (as Chatty release80 had) before this merges. `tests/stripe-beta-release.test.ts` pins this.
   - Referral credit at most the fee means a charge is never fully covered by credit, so the "credit-only settlement" path no longer runs in practice. Bundleen funds the HOA share even when credit covers the whole fee.
   - Amounts above the database's integer range stop with 409 rather than a database error.
   - Not run here (no generated Prisma client): `tests/postgres/*` integration suites and the enrollment unit tests that import the client. **Those suites still use the deducted-fee row shape** (for example `hoa-share-independent.postgres.ts` fixtures and its 500 bps rate). They must be updated to the fee-on-top shape and run on a disposable database before merge. The migration was applied to a fresh local database built from all 81 migrations, and the changed constraints were checked with good and bad rows.
3. **PR 3: UI and copy (done).** Consent screens already show all-in amounts (PR 2). This PR covers the rest:
   - Providers page: "a 10% platform fee only on paid work" becomes nothing taken out of the provider's price; residents pay Bundleen's fee on top.
   - Payment history: residents see service + Bundleen fee; providers see "Your price" (paid in full) and the fee paid by the resident. Earnings label the fee as paid by residents.
   - The price ladder says its prices are the provider's, with the fee added at checkout and shown before joining. Bid prices tell managers the same.
   - The HOA share input is limited to 0-2%.
   - Follow-up: the homepage pricing example in #136 shows provider tier prices. Add the same "fee added at checkout" line when #136 lands.

## Worked example (#137 receipt)

| Line | Cents |
| --- | --- |
| Provider price | 13000 |
| Bundleen fee (10%) | 1300 |
| Sales tax | 0 |
| **Resident pays** | **14300** |
| Provider receives | 13000 |

A $15.00 visit: 10% is 150, so the $2.00 minimum applies and the fee is 200.

## Monthly plans

When one monthly charge covers several visits, the fee is worked out once on the monthly provider total, then spread across the visit lines by `allocateFeeAcrossLines`. The spread is proportional to each line's provider cents, uses largest remainder, and breaks ties toward the earliest line. The per-line fees always sum exactly to the charge's fee.

## Owner answers (2026-12-07)

- **Sales tax:** Bundleen collects and remits sales tax when a service is taxable. Tax is charged to the resident as its own line and is never taken from the provider's price.
- **Referral credit:** credit can only reduce the Bundleen fee, never the provider's part. The provider is always paid 100%, and a credit larger than the fee carries over to the next charge. PR 2 applies credit against `feeCents` and checks Stripe's 50¢ minimum on the remaining total.

## Verification (PR 1)

- `npx vitest run tests/resident-price.test.ts tests/fee-config.test.ts`: 20/20 pass.
- Typecheck shows no errors in the new files. The full typecheck and the other suites are limited in this environment (the Prisma client cannot be generated), and the set of failing files is the same with and without this branch.

Manager validation: release81 and subsequent template references are approved from matching fresh/upgrade owned databases. Updated PostgreSQL fixtures and 125 financial integration tests pass; full unit suite4244 passed,2 skipped. Production verifier remains enabled.
