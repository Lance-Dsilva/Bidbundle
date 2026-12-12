# Stripe live storage foundation (#43)

This change prepares separate live identities; it does not activate live billing.

- `User.stripeLiveCustomerId` is independent of `stripeTestCustomerId`.
- `ProviderProfile.stripeLiveAccountId` and `stripeLivePayoutStatus` are independent of sandbox Connect setup.
- The additive migration preserves all sandbox values. Live IDs start null and live payout status starts `not_connected`.
- Explicit-mode accessors never fall back from a missing live identity to a test identity. No existing card or payment writer uses the new live fields yet.

Until the remaining provenance work is reviewed, `STRIPE_MODE=live` rejects legacy card/consent, enrollment, Connect, payment, recovery, transfer/refund, reconciliation, and payment-history operations before database/Stripe access. Webhook intake returns 503 before persisting live event references. Test mode retains its existing behavior. Keep production in test mode; adding keys does not complete activation.

## Remaining activation gates

1. Store live visit consent and verified cards separately: the existing agreement/payer/unit keys identify sandbox records and cannot be overwritten. Include mode in consent terms and setup-intent idempotency/metadata.
2. Give durable payment and event records immutable mode provenance. Preserve one economic charge identity per visit; never recharge a historical sandbox visit after switching modes.
3. Route account setup, saved-card reuse, payment recovery, transfers, refunds, webhook reconciliation, and financial observations through matching identities and provenance. Enrollment authorizations need the same isolation before live reuse.
4. Keep recurring plans, HOA revenue share, and sandbox trials test-only unless separately implemented and reviewed. Audit their outbox/cron entry points with the final live design.
5. Verify migration upgrade and fresh-install references, mixed-mode rejection, tenant/ownership checks, signed webhooks, and idempotent financial recovery with isolated fixtures. Complete controlled live acceptance only after credentials and webhook secrets are privately provisioned and applicable release approval is recorded.
6. Remove the temporary live-storage guard only as part of the reviewed end-to-end provenance implementation. Do not disable it merely because live credentials exist.

## Validation

Focused regression coverage exercises the live guard before any database or Stripe access. The opt-in owned PostgreSQL suite applies the full pre-migration history, inserts sandbox identities, upgrades, and proves later live updates preserve those values. Fresh and upgraded schema catalogs must match the committed migration-history reference.
