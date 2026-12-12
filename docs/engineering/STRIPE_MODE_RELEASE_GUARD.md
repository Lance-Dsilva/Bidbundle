# Stripe mode release guard

The Vercel build runs `verify-stripe-mode.mjs` before compilation and migrations. It checks server/browser mode parity, matching key prefixes, and both webhook signing secrets in live mode without logging values or contacting Stripe. Default inactive test mode may omit keys. Test mode may omit the public key even with hosted Checkout/Connect enabled; embedded card forms already disable themselves without it. Any supplied key must match the mode. Public configuration changes require a new build.

A live-branded deployment may explicitly set `STRIPE_PAYMENTS_ENABLED=0` without credentials; it shows setup notices and must disable every `STRIPE_TEST_*` feature. Financial callers must use the shared server readiness assertion. Actual live payment activation remains blocked until mode-scoped card, consent, payment and queued-work provenance is implemented and reviewed. There is no environment bypass. Additive live customer/account fields alone do not remove this gate.

Future live activation requires disabling the sandbox-only recurring plans/payments, HOA revenue share, and checkout trial flags. The legacy `STRIPE_TEST_CONNECT`, card setup, payments, transfers, refunds and webhook-intake names are retained: they enable mode-aware per-visit paths and are not themselves sandbox-only.

`VERIFY_STRIPE_BETA_RELEASE=1` must not accompany live mode: that verifier only supports disabled/sandbox release profiles. This configuration guard does not replace its migration-history/catalog checks. Perform a separately reviewed migration audit before a live release; disabling the sandbox verifier alone is not evidence of database readiness.

Signing secrets carry no test/live prefix. Shape validation cannot establish endpoint/account ownership. Live endpoint configuration and separate live Stripe object storage remain acceptance gates. This change does not provision credentials, activate features, migrate data, or deploy.
