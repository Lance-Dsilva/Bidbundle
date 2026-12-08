# Issue #137: Bundleen fee added on top of the provider price

## Owner decision

- Residents pay provider price + Bundleen fee + sales tax (if any). The provider is paid 100% of their rate-card price.
- Fee: 10% of the provider price, minimum $2.00 per charge. Round to the nearest cent, half up.
- Card processing is absorbed by Bundleen and is never shown as a separate line.
- HOA revenue share: default 0, capped at 2% of the provider price, paid out of the Bundleen fee.
- All current users are test users, so existing test payments and consents do not need to be migrated.

## Delivery plan (three PRs)

1. **PR 1 (this one): pure pricing and config. Nothing calls it yet.**
   - `src/lib/resident-price.ts`: `bundleenFeeCents`, `priceCharge`, `allocateFeeAcrossLines`. Integer cents; BigInt for products.
   - `src/lib/server/fee-config.ts`: `readFeeConfig()` reads `BUNDLEEN_FEE_BPS` (default 1000, max 2000) and `BUNDLEEN_FEE_MIN_CENTS` (default 200, max 1000). An invalid value throws `FeeConfigError` (status 503); there is no silent fallback.
   - Behaviour in production is unchanged.
2. **PR 2: charge paths switch to fee-on-top in one change.**
   - Move `stripe-test-payments`, `recurring-payments` and `hoa-revenue-share` from `PLATFORM_FEE_BPS` (fee deducted from the provider price) to `readFeeConfig()`. Remove `PLATFORM_FEE_BPS` in the same PR so the two models never run side by side.
   - Save `feeBps` and `feeMinCents` with each consent and plan. A charge uses the saved values, not the current env, so a resident is never charged a fee they did not see.
   - Translate `FeeConfigError` into `HoaWorkflowError` (503) in routes.
   - Compare consent caps against the all-in total (provider + fee + tax). Bump `VISIT_BILLING_CONSENT_VERSION` ("capped-completed-visit-v1") and the recurring plan terms version.
   - Use `totalCents` for Stripe's 50¢ minimum and for referral credit limits.
   - HOA share: cap at 2%, default 0, taken from the fee.
   - Update the tests that encode the deducted model: `stripe-payment-amounts`, `recurring-financial-amounts`, `recurring-financial-independent`.
   - Conflicts with PR #116 in `stripe-test-payments.ts`; rebase after whichever lands first.
3. **PR 3: UI and copy.**
   - Show provider price, Bundleen fee and total in EnrollmentBilling, ResidentBillingCard, PriceLadder, BidPrice, PaymentHistory and provider earnings.
   - Update `providers/page.tsx` ("10% platform fee only on paid work") and the homepage test that pins it.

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
