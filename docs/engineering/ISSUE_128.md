# Issue #128: Wave 1 templates — the gardener first

Stacked on #154 (#118). The template format is from #121, the saved home details from #118.

## Owner decisions (2026-12-08)

- The gardener launches in the first wave, in California, alongside pool care, and replaces the separate "Lawn mowing" card.
- **Frequency** is chosen by each homeowner: weekly, every 2 weeks (biweekly) or monthly.
- **Scope:** mow and edge, trim bushes and hedges, weed beds, blow, and haul away green waste. Haul-away is included at no extra charge, unlike competitors who charge for it.
- **Provider requirements:** business license and general liability insurance.
- **Price questions:** counted or pointed-to answers, as providers quote them. A competitor review showed bush counts in bands and weeding by front or back beds.
- **Pricing:** per visit (owner decision after review). Providers quote a price per visit for each group size, plus per-visit extras for the yard. The frequency adds no price; it sets how many visits are billed. The resident card shows the price per visit and an estimate for the month (visits a year ÷ 12). Bills charge the visits actually done.
- **Providers:** lawn care and landscaping providers both see and bid on gardener requests (owner decision). The template's category is `lawn`, with `alsoMatches: ["landscaping"]`, so vendor sourcing doesn't require the CSLB C-27 that `landscaping` sourcing uses.

## Template (`src/content/service-templates.json`, `gardener`)

| Question | Kind | Answers (first = base price) |
| --- | --- | --- |
| How often | service detail (no price; sets visits) | Monthly · Every 2 weeks (biweekly) · Weekly |
| Lawn size | home detail | No lawn · Small (under 1,500 sq ft) · Medium (1,500 to 4,000 sq ft) · Large (over 4,000 sq ft) |
| Bushes and hedges to trim | home detail | None · 1 to 5 · 6 to 10 · 11 to 20 · 21 or more |
| Beds to weed | home detail | None · Front beds · Back beds · Front and back beds |

- **Pricing:** per home per visit. The rate card form tells providers what the group prices are for ("No lawn · None · None"), so yard extras are added on top and not counted twice.
- **Not included:**
  - trees over 12 ft;
  - irrigation repair;
  - planting and new landscaping;
  - one-time cleanup of an overgrown yard;
  - fertilizing, weed-control sprays and pest treatment.
- **Proof per visit:** a before and after photo of the yard.

## Format change: resident-chosen frequency

- `frequency.cadence` may be `resident_choice`. The template must then:
  - be priced per visit;
  - ask a `service_detail` question keyed `frequency` whose answers are cadences with their shared labels (`CADENCE_ANSWERS`), least frequent first.

  `pricedQuestions()` leaves that question out of rate cards, prices and displays. A fixed-cadence template may not ask `frequency`.
- `alsoMatches` names other provider trades that see and bid on the service. They are read from the request's frozen template, or from the catalog before the request has one. Admin vendor sourcing and outreach (`vendor-sourcing.ts`, `vendor-outreach.ts`) still match on the request's own category only, so outreach for a gardener request reaches lawn-care vendors. `requestTradeCategories()` is used by the provider feed, new-request notices and bid submission.
- `cadenceLabel` reads "Each home chooses: monthly, every 2 weeks (biweekly) or weekly, year-round".
- Each sign-up's answers record its frequency, ready for scheduling (#138).

## Home details

- `lawn_size`, `shrubs` and `weed_beds` join `HOME_DETAILS`, so any later yard service reuses them.
- Migration `20261208000400_yard_home_details` widens the database's allowed list. It is additive: nothing is removed. `tests/home-details-migration.test.ts` keeps the list and the code in step.

## Pest & mosquito control (follow-up PR, stacked on #156)

Owner decisions (2026-12-08):
- **One service, not two:** pests and mosquitoes are "Pest & mosquito control", category `pest_control`. The homepage card is merged into one in #157.
- **Frequency:** each homeowner chooses every 3 months, every 2 months or monthly, priced per visit like the gardener.
- **Mosquito treatment:** an optional add-on, "Add mosquito treatment for the yard" (no/yes, a service detail with its own price per visit).
- **Price:** depends on home size only. "Under 3,000 sq ft" or "3,000 sq ft or more" is a new shared home detail, saved to the home. Migration `20261208000500_home_size_detail` widens the allowed list.
- **Return visits:** free between scheduled visits if covered household pests come back, not mosquitoes. No response time is promised; the owner can add one later. Billing (part 3) must record a return visit as a non-billable redo (`redoOfVisitId`, which charging already refuses) so it is never charged.
- **Scope:** the outside is treated at each visit, the inside on request when someone is home. Proof photos are of outside areas only, because HOA staff can see visit photos.
- **License:** California Structural Pest Control Board company registration (Branch 2, General Pest), plus a business license and general liability insurance. This was my assumption, since the owner didn't choose. California's Department of Pesticide Regulation lets Branch 2 businesses control mosquitoes outdoors in the immediate environment of a home ([DPR notice](https://www.cdpr.ca.gov/?p=4601)), so the add-on is covered when it's done around the home. Companies also register with each county's agricultural commissioner. The written treatment notice is Bundleen's proof rule, not the notice the law requires before treatment.
- **Not included:** termites, bed bugs, rats and mice, fumigation, and bees, wasp nests or wildlife that need removal.
- **Winter:** the mosquito add-on runs year-round once chosen. A resident changes it by leaving and rejoining. Changing service details without leaving could come later.

## Not in this PR

- **Price per answer on the card:** showing "+$" next to each answer is the next PR.
- **Special instructions:** the notes field ("don't cut the roses") comes later with the privacy handling in #142.
- **Front yards:** dropped (owner decision, 2026-12-08: keep it simple). The HOA is not asked whether it maintains front yards, and #128's last criterion no longer applies. A resident answers "Beds to weed" (none, front, back, or both) for their own home.
