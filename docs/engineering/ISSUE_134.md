# Issue #134: Launch dashboard

`/app/admin/launch` (admin only, linked under Overview) lists every active community. Communities closest to starting a service come first.

## Data (no schema change)

| Column | Source |
|---|---|
| Announcement | HOA onboarding status. `residents_inviting` or `live` shows "Residents invited"; earlier stages show "Not sent". Neighborhoods have no HOA announcement. No announcement approval or send date is stored yet (#124's kit doesn't store one either). |
| Interested | "I'm interested" sign-ups (#127, `ServiceInterest`) whose `communityId` is the community, signed-in residents and matched visitors alike, grouped by service and named from the service catalog. Most sign-ups first; "None yet" when there are none. Visitors whose address matched no community are not counted anywhere on this page. Interest does not change status, sort order or next step. |
| Joined / needed | Joined participations on each request whose status is `collecting_interest` through `in_progress`. Needed is the request's `minHomes`, or 1 when unset (opening bidding needs at least one joined home). |
| Provider quotes | Every bid except `draft` and `withdrawn`. Awarding marks the other quotes `rejected`, and they still count as received. "Chosen" means the request has an agreement or an accepted bid. |
| Status | Active if any agreement is `active`; Gathering if any request is open; otherwise Not started. |
| Next step | Open a service request → Send announcement. After that it follows the request status of the community's service closest to starting: enrolling = Find N more homes / Open bidding; open for bids = Get N more quotes (target `TARGET_QUOTES` = 3) / Choose a quote; bidding closed = Choose a quote / No quotes: review request; awarded = Start service. Quotes are only requested while bidding is open. |

Sort order: Gathering (fewest homes still needed first), then Not started, then Active. Ties go to more homes joined, then name. The page reads at most 200 communities and says when it has cut the list short.

No existing analytics event (#57) carries per-community launch state, so the page reads operational records instead.

## Follow-ups

- When announcement approval and send dates are stored: replace the onboarding-status proxy.
- When #122's template requests merge: include them, if they use a new table.
