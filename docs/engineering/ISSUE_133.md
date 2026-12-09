# Issue #133: /test HOA tour on the multi-service, tiered model

## What changed

- `/test` is still the static `public/hoa-tour.html` (rewrite in `next.config.mjs`, noindex headers unchanged).
- The old manager dashboard (service requests, bid comparison) is replaced by the resident view:
  - **Services in Willow Terrace**: pool care Active, gardener Gathering (2 of 3 homes; joining it updates the count and the mascot), three Coming soon services with "I'm interested". Toggle buttons keep their label and change only `aria-pressed`.
  - **Pool care price by group size**: tiers 3–5 / 6–9 / 10–19 / 20+ using the homepage's sample all-in prices (`src/content/marketing/homepage-example.json`: $187, $170.50, $148.50, $126.50). The current tier is highlighted, and "N more homes to lower the price" is computed from the fictional joined count (7). Joining or cancelling in the preview moves the count.
  - **Planned for the first pilot**: join any time, cancel any time, report a problem within 48 hours, plus a "Report a problem" button on a sample visit.
- The mascot walkthrough now has three questions (services, tiers, terms). Escape, Close, Cancel and Restore still work.

## Guarantees kept

- Fictional data only. CSP unchanged (`connect-src 'none'`, `form-action 'none'`): no network calls, no forms, no external URLs.
- No schema change, no API, nothing from Stripe.
- Prices are labelled as samples and match the homepage example. Terms promise no more than the homepage's "planned for the first pilot" wording (`src/app/page.tsx` `plannedTerms`).

## Tests

`tests/hoa-tour.test.ts` loads the page in jsdom with its scripts running. It checks the three service groups, the tier ladder against the homepage example, the computed next-tier message before and after join/cancel, the pilot terms and report button, the mascot walkthrough, and that the page stays network-free and mapped to `/test`.
