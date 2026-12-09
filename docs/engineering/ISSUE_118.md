# Issue #118: Exact all-in quote from home details

Stacked on #153 (#122 part 2: residents join a standard service). Flag: `SERVICE_TEMPLATE_REQUESTS` (off).

## Defaults (owner can change before merge)

- Card processing is paid from Bundleen's fee. The resident price is the provider's price plus Bundleen's fee, with no other fees.
- Sales tax is left to #145. There is no tax line yet.
- Home details belong to the home. Any active resident of that home updates them by joining a service with different answers.
- A changed home detail applies to future sign-ups only. Sign-up answers are fixed (guard trigger); leaving and rejoining reprices.

## What this PR does

- **One calculation** (`src/lib/service-templates/resident-quote.ts`):
  - `residentQuote` returns `lines`: the provider's price for the group size, each paid option ("Pool size: Large"), then Bundleen's fee. The lines always add up to `totalCents`; the function throws otherwise.
  - `residentTierQuotes` prices the same home at every group size with that same function.
  - Part 3 billing must use `residentQuote` with the fee settings saved on the sign-up.
- **Option prices** (`pricing.ts`): `providerPriceCents` also returns each non-baseline answer's price, so the breakdown and the total come from one loop.
- **Home details** (`CommunityUnitHomeDetail`, migration `20261208000300_home_details_and_quoted_fee`):
  - one answer per detail per home;
  - only the shared `HOME_DETAILS` keys and answers are allowed (database CHECK);
  - no names or roster data.

  Joining saves the service's `home_detail` answers to the home. Any service that asks the same detail starts from the saved answer, and is priced straight away when the saved details answer every question. `service_detail` questions are never prefilled.
- **Quoted fee** (`ServiceTemplateEnrollment.feeBps`, `feeMinCents`):
  - each sign-up records the fee settings its price was quoted with, the same settings used to check `expectedTotalCents`;
  - the guard requires them on every new sign-up and keeps them fixed on cancel.
- **Resident card:**
  - itemised breakdown and "No other fees";
  - the price at every group size, with the current size marked (`aria-current`);
  - "Saved for your home" under prefilled home details;
  - a note that home details are saved for other services.

## Tests

- `tests/service-template-resident-quote.test.ts`:
  - lines add up to the total;
  - baseline answers add no line;
  - every group size matches `residentQuote`;
  - the $2 minimum fee applies at every size.
- `tests/service-template-enrollment.test.ts`:
  - prefill and pre-price from saved details;
  - invalid or partial saved details;
  - service details are not prefilled;
  - a join records the fee settings and saves the home details;
  - nothing is saved when the price changed.
- `tests/service-enrollment-card.test.tsx`: prefill, breakdown, price at every group size, saved note.
- `tests/postgres/service-template-requests.sql`: allowed details only, one per home, fee settings required and fixed.

## Review follow-ups

- **Joined homes:** a joined home is priced with the fee settings its sign-up recorded, so the card matches what its bills will charge even after the settings change.
- **One fee reading:** a join reads the fee settings once for the price check and the record. A test makes successive reads differ to prove it, and each catalog template has a test showing the recorded sign-up reproduces the quoted total.
- **Database list of details:** `tests/home-details-migration.test.ts` fails if the database's allowed details drift from `HOME_DETAILS`.
- **Saving home details:** one native `INSERT ... ON CONFLICT` per detail, in key order, so two joins on the same home neither collide nor deadlock.
- **Moving:** saved details stay with the home when residents change. A new resident starts from the previous resident's answers and can change them.
- **Deploying:** keep `SERVICE_TEMPLATE_REQUESTS` off until #153 and this PR are both deployed. Previews skip migrations, so they won't have the new table or columns. The new guard also rejects sign-ups from #153's code alone, because that code doesn't record fee settings.

## Follow-up: price next to each answer

Like a competitor's form, but all-in.
- **What residents see:** each choice shows what it adds to the resident's price, for example "+ $27.50 per month" or "+ $11.00 per visit". A frequency choice for the gardener shows its monthly estimate instead, for example "about $419.47 a month".
- **Calculation (`answerPrices`):** the amount is what an answer adds over the question's first (base) answer, priced through `residentQuote` with the resident's other answers as chosen, so Bundleen's fee and its minimum are included. The card says "Amounts are what each choice adds over the first choice, all-in."
- **Frequency estimates:** a frequency's monthly estimate is a whole price. It is shown only once every question is answered and priced.
- **Saved details:** before the resident answers, the server prices the home's saved details with base answers for the rest, so amounts show at once.
- **Request load:** each radio change sends one quote request; out-of-order replies are dropped (`quoteSeq`). There is no debounce; human click rates keep this small.
- **Half-answered forms:** the card prices them with the base answer for the rest (`baseAnswers`). It hides the amounts whenever they were priced for answers other than the ones on screen.

## Not in this PR

- **Quote equals first charge:** needs monthly billing (#122 part 3, #56). The fee settings saved here are what that test will use.
- **Other templates:** lawn, window and pet-waste templates come with #128. `HOME_DETAILS` already has `lot_size` and `stories`.
- **Editing home details outside a join:** not built yet. Today they change only when someone joins with different answers.
- **Public price list:** prices by address, before having an account, are #117.
- **Sales tax line:** #145.
