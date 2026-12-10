# Issue #134: Launch dashboard

`/app/admin/launch` (admin only, linked under Overview) lists every active community. Communities closest to starting a service come first.

## Data (no schema change)

| Column | Source |
|---|---|
| Announcement | HOA onboarding status. `residents_inviting` or `live` shows "Residents invited"; earlier stages show "Not sent". Neighborhoods have no HOA announcement. No announcement approval or send date is stored yet (#124's kit doesn't store one either). |
| Interested | Shows "Not tracked yet" until per-service resident interest exists (#127). |
| Joined / needed | Joined participations on each request whose status is `collecting_interest` through `in_progress`. Needed is the request's `minHomes`, or `MIN_GROUP_HOMES` (3) when unset. |
| Provider quotes | Bids with status `submitted` or `accepted`. "Chosen" means the request has an agreement or an accepted bid. |
| Status | Active if any agreement is `active`; Gathering if any request is open; otherwise Not started. |
| Next step | Open a service request → Send announcement → Get N more quotes (target `TARGET_QUOTES` = 3) → Choose a quote → Find N more homes → Start service. Taken from the community's service closest to starting. |

Sort order: Gathering (fewest homes still needed first), then Not started, then Active. Ties go to more homes joined, then name. The page reads at most 200 communities and says when it has cut the list short.

No existing analytics event (#57) carries per-community launch state, so the page reads operational records instead.

## Follow-ups

- When #127 lands: fill the Interested column.
- When announcement approval and send dates are stored: replace the onboarding-status proxy.
- When #122's template requests merge: include them, if they use a new table.
