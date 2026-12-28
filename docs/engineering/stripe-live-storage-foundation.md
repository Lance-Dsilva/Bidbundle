# Stripe live storage foundation (#43)

Migration 90 adds independent `User.stripeLiveCustomerId`, `ProviderProfile.stripeLiveAccountId`, and `stripeLivePayoutStatus`. Existing sandbox values are preserved; live IDs start null and payout status starts `not_connected`. Explicit-mode accessors never fall back to a sandbox identity.

Migration 91 completes immutable request and financial-record provenance for finite per-visit payments. See [payment environments](stripe-payment-provenance.md) for routing and historical-data constraints. Existing test requests stay test-only; live billing requires a new live request and new consent/card setup.

The owned PostgreSQL upgrade test seeds sandbox identities before migration 90 and verifies that subsequent live updates leave them unchanged. Fresh and upgraded schema catalogs match their committed migration-history references.

Deployment is separate from activation: production may use live mode with payments explicitly disabled before credentials are added. See [production activation](stripe-production-activation.md). Recurring billing, referral credits and HOA revenue sharing are excluded from live billing. Real processor acceptance remains pending until credentials and webhooks are configured privately.
