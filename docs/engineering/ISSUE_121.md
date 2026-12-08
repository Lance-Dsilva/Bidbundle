# Issue #121: Shared template format for recurring services

## Goal

Every recurring service is described by one template, stored as data. Adding a service means adding an entry to `src/content/service-templates.json`, not writing new code.

## This PR (first step, no database change)

- `src/lib/service-templates/schema.ts`
  - `NEIGHBOR_TIERS`: the same four bands for every service (3–5, 6–9, 10–19, 20+). The minimum group is 3 homes.
  - `serviceTemplateSchema` (zod, strict) holds:
    - `serviceKey`, display name, and a `category` from `SERVICE_CATEGORIES` (provider matching is unchanged; several templates may share a category);
    - scope, not included;
    - frequency (cadence plus year-round or seasonal months) and price unit (per home per month or per visit);
    - 1–4 price questions. Each question has exactly one baseline answer and is tagged `home_detail` or `service_detail` for #118;
    - proof per visit, valid complaints and provider requirements.
  - `parseRateCard(template, input)` checks a provider's prices against the template:
    - one price per tier, and the price never rises as more homes join;
    - exactly one non-negative fixed price for each non-baseline answer;
    - nothing extra.
- `src/lib/service-templates/pricing.ts`: `providerPriceCents` = tier price + answer adjustments, in integer cents. It refuses fewer than 3 homes, missing or unknown answers, and a rate card for another service.
- `src/lib/service-templates/catalog.ts` loads and validates the JSON at import, checks keys are unique, and provides `getServiceTemplate(key)`.
- Pool care (`pool_care`) is the first template, with the scope, exclusions, proof and questions from #121/#122.

The prices are the provider's. The resident's all-in price adds Bundleen's fee on top with `priceCharge` from #137 (`src/lib/resident-price.ts`, in PRs #147–#149), once that merges.

## Deliberately unchanged

- The existing pool flow: `pool-bid-template.ts`, the `poolTemplate`/`poolQuote`/`poolTier` columns and their database triggers, and the price ladder. Existing pool requests behave exactly as before.

## Decisions

- **Service keys match the homepage catalog (#136).** A template's `serviceKey` uses the same key as #136's `src/content/marketing/service-catalog.json` (`pool_care`, `pest_control`, `yard_maintenance`, `lawn_mowing`, `mosquito_control`, ...). That lets the homepage switch a service from Coming soon to live by matching keys, without code (#128). `serviceKey` and `category` are separate fields; for pool care they happen to share a name.
- **Home details are shared.** `HOME_DETAILS` in `schema.ts` fixes the key, label and answers of every home detail (pool size, spa, lot size, stories). A template's `home_detail` question must match its entry exactly, so a detail saved to the home (#118) means the same thing for every service.
- **Seasons** may wrap the new year (November to February is `startMonth: 11, endMonth: 2`). A one-month season is rejected; use `year_round` or a longer range.
- **Keys** are lowercase, start with a letter and are 2–40 characters, so answers like 1 or 2 dogs are written `one_dog` / `two_dogs`.
- **The catalog is frozen**, so no caller can change a template in memory.
- **Pricing never trusts an unchecked rate card.** `providerPriceCents` re-checks the tier and answer prices, so a card read from storage cannot produce a negative or oversized price.

- Price adjustments are non-negative and the baseline answer adds 0. A cheaper option is expressed by making it the baseline.
- Templates live in JSON under `src/content/`, next to the homepage catalog. #136's `service-catalog.json` is marketing copy keyed by service family; it should link to these `serviceKey`s when both are on main.

## Next steps

- **#122:** move pool care onto this format. This needs a new request/enrollment shape and an additive migration (new columns or table for the template key, answers and rate-card snapshot; the `poolTemplate` column's trigger can't hold it). Keep v1 pool requests on the old path. Replace the hard-coded `pool_care` in `provider-bid-invitations.ts`. Store chlorine and pH proof readings.
- **#119:** save rate cards per provider and service area, and add the rate-card UI. `version` is the schema format, not the template's content. Saved rate cards must record which template revision they were priced against, because adding an answer later makes older cards fail to price (safely, with an error).
- **Cadence:** add `every_6_months` when a twice-a-year service (for example solar panel cleaning) gets a template.
- **#128:** add pest control, yard maintenance, lawn mowing and mosquito control as JSON entries. Mosquito control maps to `pest_control` and yard and lawn to `landscaping`/`lawn` until new categories are added.
- **#117/#118:** show the all-in resident price using the #137 fee helpers.

## Verification

See the PR's Validation section.
