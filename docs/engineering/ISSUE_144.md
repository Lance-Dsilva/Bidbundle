# Issue 144: owners and renters

Owner decision (Dec 29, 2026): renters can join.

## What was built

- A resident says once per home whether they own or rent it. A renter also confirms `RENTER_CONFIRMATION` (`src/lib/home-residency.ts`), the only place that wording lives. **It is a draft the attorney has not approved.** Each answer stores the exact text accepted, so changing the wording never alters an earlier confirmation, and a page showing old wording cannot confirm the new one.
- The question is on My community and in the shared-link sign-up. The server refuses a join or card setup without an answer: `joinServiceEnrollment`, the `join` and `enrollment` routes, and the shared-link card step. Residents who joined earlier are not affected; they answer before their next join.
- The HOA never sees the answer. Only the resident's own community page and sign-up read it.
- One active sign-up per service per home was already enforced by a unique index; an owner and a renter of the same home cannot both join.

## Moving out

"I moved out" on My community ends the membership. This replaces "transfer" in the acceptance criteria: nothing passes to the next occupant, who gets their own invitation.

- Monthly services stop at once through the existing triggers. Completed visits are still billed to the person who left.
- Joined requests that are still gathering homes are declined. One-time jobs already awarded are not cancelled; the page says so.
- The home becomes vacant, so the manager can invite the next occupant.
- The answer ends and the home's entry notes are deleted by a trigger, also when an admin removes or moves the resident.
- The resident hub no longer lists visits billed to an earlier occupant of the home.
- Refused for someone who also holds an HOA role, and while an older fixed-price recurring plan is active, because that plan ends with notice.

## Still open

- Resident terms that cover renters: a draft exists and waits for the attorney.

## Data

`HomeResidency` (migration `20261229030000_home_residency`) is additive. One current row per membership; earlier answers are kept. The schema reference gains one trigger and one function on `CommunityMembership`.

## Tests

`tests/home-residency-ui.test.tsx`, `tests/shared-enrollment-*.test.*`, `tests/service-template-enrollment.test.ts`, and on a disposable database `tests/postgres/rate-card-billing.postgres.ts` and `tests/postgres/shared-enrollment-independent.postgres.ts`.
