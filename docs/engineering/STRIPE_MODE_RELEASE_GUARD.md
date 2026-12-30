# Stripe mode release guard

The Vercel build validates its target environment, then runs `verify-stripe-mode.mjs` before compilation or migrations. Server and browser modes must agree. Public configuration changes require a new build. No validation prints credentials or contacts Stripe.

A live deployment may set `STRIPE_PAYMENTS_ENABLED=0` before credentials exist. It shows setup notices and financial callers reject processing through shared readiness checks. Sandbox feature flags must be off. Test mode may omit its browser key for hosted Checkout/Connect; embedded card forms remain unavailable without it.

Live activation requires `STRIPE_PAYMENTS_ENABLED=1`, matching live secret and publishable keys, both webhook signing secrets, and completed provenance/release acceptance. All `STRIPE_TEST_*` feature switches remain off in live mode; live per-visit functionality uses the shared readiness gate instead. HOA revenue sharing and referral credits remain disabled because their historical ledgers are not separated by mode. Recurring plans are separated by mode and may be on; see `ISSUE_56_LIVE_MODE.md`.

The old sandbox verifier must be off in live mode. Independent `verify-database-release.mjs` checks migration history and the approved schema catalog before migrations and after the build. A postflight with pending migrations fails publication. No environment flag disables this production database verification.

Webhook secrets have no test/live prefix. Shape validation cannot prove endpoint/account ownership. Credentials, webhook configuration and controlled processor acceptance still require verification before enabling real-money payments.
