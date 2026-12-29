# Issue #126: "Services in [HOA name]" on the resident community page

Part of #126. Replaces the single "Community service requests" list on
`/app/homeowner/community` with groups. No schema change, no new API.

## Groups (`src/lib/resident-services.ts`)

| Group | Which requests | Card |
|---|---|---|
| Active | An `active` agreement for the request, or status `scheduled` / `in_progress` | The existing request card |
| Gathering | `collecting_interest`, `open_for_bids`, `bidding_closed`, or `awarded` without an active agreement | The existing card plus "2 of 3 homes signed up" (`joinedCount` of `minHomes`; just the count when there is no minimum) |
| Coming soon | Coming-soon catalog services (#127 `ComingSoonServices`) except any service that already has an Active or Gathering request here, matched by `serviceTemplateKey`, else `category` | Name and "I'm interested" |
| Past requests | Everything else (`completed`, `cancelled`, `failed`), collapsed | The existing card |

Coming soon shows once, under the first community, because "I'm interested"
is saved per account. If the list cannot load, it says so instead of claiming
nothing is coming.

Known limits:
- Only `pest_control` has both a coming-soon catalog key and a request
  category today, so it is the only service that can be hidden as a duplicate.
  Template keys added later (#121) match automatically.
- The resident hub loads the newest 10 agreements per community
  (`src/lib/server/hoa-market.ts`). An `awarded` request whose active agreement
  is older than those 10 would show under Gathering.

Inside each group, services the resident joined come first, then the newest.
Join, decline, pool tier, enrollment, bids and the referral form work exactly
as before: the card is the same component code, only moved.

## Differences from the issue text

- The issue says a service moves to Gathering once a provider quote is chosen.
  Today residents join while a request is `collecting_interest`, before
  bidding, so Gathering starts there. If the flow changes to "price first,
  then join" (#119, #125), only `GATHERING_STATUSES` needs to change.
- Not built here, because they depend on other issues:
  - Pause and Cancel on Active services: #131 (billing must confirm it stopped).
  - Invite neighbors on joined services: #120 (personal links need storage).
  - Current price, next visit and homes needed for the next tier on Active
    cards: the price ladder already shows on requests that have one; a per-card
    next visit needs visits linked to their request.

## Tests

`tests/resident-services.test.tsx`: grouping, joined-first order, the offered
keys that hide duplicates from Coming soon, the homes label, and the rendered
page (headings, groups, no duplicate service, Past collapsed).
