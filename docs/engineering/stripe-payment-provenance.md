# Stripe payment environments

Migration 91 preserves existing records as `test` and makes payment provenance immutable. New requests capture the server payment mode. Agreements, consents, cards, authorizations, payments, attempts, refunds and financial observations inherit their parent mode in PostgreSQL; webhook inbox rows capture the verified Stripe event mode. Live identities use the separate customer and provider fields introduced in migration 90. Historical test requests must never be converted into live requests: create a new live request and collect new live consent and card setup.

The finite completed-visit payment path selects only the current environment's identities and validates stored provenance before using processor references. History, provider totals, reconciliation and refund queues filter their environment. Outbox selection joins agreement provenance before its limit, so parked historical jobs neither consume attempts nor starve current jobs. Live card and payment inserts validate their customer's live identity and payments validate the provider's live account.

Live deployment with payments disabled is supported by the separately reviewed readiness configuration. This migration does not activate payments. Live operations require explicit readiness and matching credentials; missing credentials return an unavailable response. No sandbox credentials or real processor calls are needed for the mocked transport tests or isolated database rehearsal.

Recurring billing, referral credit balances and HOA revenue sharing remain unavailable in live mode. The live finite payment path does not reserve or settle legacy referral credits, rejects nonzero HOA share rates, and the database neither accrues live payments into the old HOA ledger nor permits direct live entries there. These capabilities need separate mode-scoped storage before activation.

Release gates remain: integrated test/build review, migration history/catalog preflight and postflight, approved deployment, and credentials configured privately. Real live payment execution is not certified by mocked tests. No historical payment is retried using the opposite environment's key.

Reproduce the owned-database behavioral check from the repository root with `TEST_DATABASE_URL=<owned localhost reviewlive_* database URL> node scripts/stripe-live-provenance-owned.cjs`. It creates and removes a separate fixture database, requires localhost and the review prefix, and makes no Stripe calls. Never point it at a production connection or tunnel.
