# Issue #56: recurring billing in live mode

Recurring billing was test-only: it accepted only test keys, read only the test customer and account fields, and its rows did not say which Stripe environment they belonged to. This change separates the two environments, the way `20261212000000_stripe_payment_provenance` did for one-time payments. **It does not turn anything on.**

## What changed

- `RecurringPlan`, `RecurringSubscription`, `RecurringCharge` and `RecurringChargeRefund` have a `stripeMode`. Database triggers copy it from the parent record and make it immutable. Existing rows stay `test`.
- Both database guards check the customer and payout account that match the row's mode.
- Server code uses the key, ID fields and `livemode` value of the deployment's mode. A row from the other environment is refused, and the scheduled worker skips it.
- Live recurring charges can't carry an HOA share or a neighbor credit. The app and the database both check this.
- New bills wait until the 72-hour problem-report window has closed for every completed visit they cover (`QUALITY_REPORT_WINDOW_MS`, owner decision of December 28). A report that is still open doesn't stop the resident's charge, but it already holds the provider's payout.
- Resident screens and failed-payment emails follow the mode. The consent line names Bundleen as the company that charges the card.

## Turning on live recurring charges

Live recurring billing needs `RECURRING_PLANS=1` and the shared live gate: `STRIPE_PAYMENTS_ENABLED=1`, live keys and both webhook secrets. `RECURRING_TEST_PAYMENTS`, `HOA_REVENUE_SHARE`, `REFERRAL_CREDITS` and every `STRIPE_TEST_*` switch must be off.

To stop every charge, set `STRIPE_PAYMENTS_ENABLED=0` and redeploy. The build accepts that with `RECURRING_PLANS` still on. Providers can't set a first service date while live payments are off, because residents couldn't save a card.

Before setting either switch in production:

1. A full run passes in Stripe test mode: saving a card in the browser, bank confirmation, webhooks, a monthly bill, a failed payment, a refund and a provider payout.
2. The attorney approves the payment terms.

The production site itself can run in Stripe test mode while it holds only test data. Records made in test mode stay in test mode, and live mode refuses them, so a test plan can never charge a real card.
