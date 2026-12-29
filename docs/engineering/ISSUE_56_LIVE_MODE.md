# Issue #56: recurring billing in live mode

Recurring billing was test-only: it accepted only test keys, read only the test customer and account fields, and its rows did not say which Stripe environment they belonged to. This change separates the two environments, the way `20261212000000_stripe_payment_provenance` did for one-time payments. **It does not turn anything on.**

## What changed

- `RecurringPlan`, `RecurringSubscription`, `RecurringCharge` and `RecurringChargeRefund` have a `stripeMode`. Database triggers copy it from the parent record and make it immutable. Existing rows stay `test`.
- Both database guards check the customer and payout account that match the row's mode.
- Server code uses the key, ID fields and `livemode` value of the deployment's mode. A row from the other environment is refused, and the scheduled worker skips it.
- Live recurring charges can't carry an HOA share or a neighbor credit. The app and the database both check this.
- New bills wait until the 72-hour problem-report window has closed for every completed visit they cover (`QUALITY_REPORT_WINDOW_MS`, owner decision of December 28). A report that is still open doesn't stop the resident's charge, but it already holds the provider's payout.
- Resident screens and failed-payment emails follow the mode. The consent line names Bundleen as the company that charges the card.

## What still blocks live recurring charges, on purpose

`stripePaymentsReady()` and `scripts/verify-stripe-mode.mjs` both refuse `RECURRING_PLANS=1` in live mode. Remove those two checks together, only after the list below is done.

1. Standard services (pool care, gardener) create plans, subscriptions and visits from enrollments. This waits on the five questions on #56.
2. The notice period for those services is decided. Database guards require 30 local days today; the owner's rule is that residents can leave at any time.
3. A sandbox run passes for card saving, bank confirmation and webhooks in a browser.
4. The attorney approves the payment terms.
