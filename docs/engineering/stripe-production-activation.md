# Live Stripe production setup

The production release uses `STRIPE_MODE=live` and `NEXT_PUBLIC_STRIPE_MODE=live` with `STRIPE_PAYMENTS_ENABLED=0` until setup and acceptance are complete. The disabled deployment accepts no card setup, charge, transfer or refund requests. Sandbox trial pages and endpoints are unavailable. Historical sandbox records are retained.

## Credentials

Add these to the **Bidbundle project → Settings → Environment Variables → Production** in Vercel, without posting their values in chat, issues, or pull requests:

- `STRIPE_SECRET_KEY`: live restricted/secret key, stored as Secret. Replace the old test value if present.
- `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`: matching live publishable key, stored as Config because it is public.
- `STRIPE_WEBHOOK_SECRET`: signing secret for the platform endpoint, stored as Secret.
- `STRIPE_CONNECT_WEBHOOK_SECRET`: signing secret for the Connect endpoint, stored as Secret.

Production endpoints are `https://bundleen.com/api/stripe/webhook` (platform) and `https://bundleen.com/api/stripe/connect-webhook` (Connect). Register them in the live Stripe account; sandbox endpoint secrets cannot be reused.

Adding credentials does not enable payments on its own. Keep `STRIPE_PAYMENTS_ENABLED=0` until the exact release has passed mode-isolation, migration and webhook acceptance. Enabling it requires a fresh production build, matching client/server mode and credentials, and completed payment provenance review.

Keep `STRIPE_TEST_CHECKOUT_TRIAL`, other `STRIPE_TEST_*` feature switches, `RECURRING_TEST_PAYMENTS`, `HOA_REVENUE_SHARE`, and `REFERRAL_CREDITS` disabled in live mode. `RECURRING_PLANS` may be on in live mode; see `ISSUE_56_LIVE_MODE.md`. `STRIPE_TEST_APP_URL` is a legacy origin setting, not an enable switch. Set `APP_URL=https://bundleen.com` for live onboarding redirects.

The old sandbox release verifier is disabled for live configuration. Independent database verification still runs before migrations and after the build; it checks migration checksums, approved schema catalogs, and financial invariants. Never bypass a failing verification to activate payments.

## Historical data

Do not delete or overwrite sandbox customer, provider, card, consent or payment records. Existing sandbox service requests remain test-only. New live service requests must be created for live billing; a mode switch must never charge a historical sandbox visit.
