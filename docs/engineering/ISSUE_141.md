# Issue 141: missed visits and backup providers

Missed visits, the 48-hour catch-up and the repeat alert are in `src/lib/server/missed-visits.ts`.

## Backup provider

Owner decision, December 30, 2026: when a provider is replaced, homes move automatically. Residents get a notice and can leave at once, and no home pays more.

1. The HOA opens a new request for the same service. The backup provider quotes, is chosen, and sets a first service date, as for any award.
2. An admin opens **Backup providers** and moves the homes (`src/lib/server/service-replacement.ts`). The change starts on the backup provider's first route day at least 7 days away, in a month whose price is not set yet.
3. Each home gets a sign-up and monthly billing under the backup provider's own agreement, with the card it already saved. The old plan ends that day.

No agreement, plan, bill or charge changes its provider, so each provider is paid for its own visits. In the month of the change a resident can get two bills, one per provider. The $2 minimum fee applies to each bill.

The database repeats the rules (`20261230100000_backup_provider`): an active admin, the same service in the same community, a different provider, no tier or extra above the old rate card, 7 days of notice, and the same payer, home and card for each moved subscription. The first month is never priced for a smaller group than the old service was.

A home is not moved if it has an unpaid bill that paused its visits, or if the resident moved out. It is told why, and its service ends with the old provider. A resident who leaves the old service before the change also leaves the new one.

## Still open

- The 30-day written notice in the provider agreement (#146).
- Attorney review of the notice to residents.
