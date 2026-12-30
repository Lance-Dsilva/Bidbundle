# Issue #142: home access notes

## Storage
- `CommunityUnit.accessNotes` holds `enc:v1:<base64(iv | tag | ciphertext)>`, encrypted with AES-256-GCM. The home's id is the additional authenticated data, so a note copied onto another home will not decrypt. No schema change.
- Key: `ACCESS_NOTES_ENCRYPTION_KEY`, 32 random bytes in base64 (`openssl rand -base64 32`). Set it in every Vercel environment that saves notes.
  - Without the key, saves return 503. Notes are never stored in plain text.
  - Without the key, encrypted notes read as empty.
- Notes saved before this change are plain text. The daily `/api/jobs/outbox` run encrypts them in batches of 200 once the key is set.

## Who sees them
- The resident edits them on `/app/homeowner/profile`, using `GET|PUT /api/homeowner/access-notes`. The home comes from the session's active membership.
- The provider sees them on visits for its own `active` agreements only.
- They are removed from the HOA manager dashboard, from the admin/HOA unit lists (`listUnits`), and from the unit create/edit forms and schemas. Emails never contained them.
- An audited admin view of one home's notes was not added. It needs a new `AdminAuditAction` value, which means a migration. Admins currently have no view of notes at all.

## Retention
`purgeStaleAccessNotes` is opt-in maintenance; see the review repair notes below for the actual lifecycle and concurrency safeguards.

## Review repair / remaining acceptance
This is a partial implementation of #142, not a resolving change. The owner-added per-resident/per-service special-instructions field (storage, editing and provider visit display) and the audited admin single-home view still need implementation and their own tests. Do not close #142 on merge.

Provider notes now require an active agreement and a non-cancelled visit. For template services they additionally require an active enrollment for that exact home and agreement; another home's enrollment does not grant access. The resident hub already queries only the session user's active memberships and each membership's current unit.

Automatic retention is **on for the production deployment**, as the product owner decided on December 30, 2026. Setting `ACCESS_NOTES_RETENTION_ENABLED=false` turns it off. Previews share the production database, so it stays off there and in development unless the setting is `true`. Planned visit dates are never evidence that service ended: open visits are protected regardless of agreement state; actual completion/status changes, occurrence closure, and agreement changes inside the retention window protect the home. Ended agreements' later edits conservatively extend retention. In a standard service, a home that left is judged by its own enrollment and visits, even while the agreement goes on for its neighbors.

Enabled cleanup processes at most 200 homes per transaction. It locks `CommunityUnit`, `ServiceAgreement`, `ServiceOccurrence`, `ServiceTemplateEnrollment`, and `ServiceVisit` in a fixed order with SHARE ROW EXCLUSIVE locks before checking eligibility and deleting, so resident edits and lifecycle writers cannot race deletion. Those locks temporarily block writes across these tables. Lock wait is limited to 100ms, each statement to 2 seconds and the transaction to 5 seconds. Contention aborts the transaction and is reported through `accessNotesFailed`; the next outbox run may retry. This cost is why activation remains an explicit operational gate.

The optional PostgreSQL regression suite runs only with `ACCESS_NOTES_TEST_DATABASE_URL` pointing to a disposable localhost database named `review171`. It exercises actual Prisma filtering and concurrent service activation/resident-edit transactions. Never point it at a shared database. The local fixture schema is intentionally limited to the fields used by the retention query.

All deployments sharing the database must use the same persistent encryption key. Backfill automatically converts at most 200 legacy plaintext notes per outbox run after the key exists, using compare-and-swap; do not rotate the key without a separately reviewed re-encryption plan.

## Notes for one service

A resident can also write notes for one standard service. Its provider sees them with the home's notes, and the home's other providers do not. They are kept with the home's notes in the same encrypted `CommunityUnit.accessNotes` value (`src/lib/access-notes-document.ts`), so deletion, move-out and the audited admin view cover them, and no schema change is needed. A box appears for each standard service the home is enrolled in, and for any service that already has notes. Every reader must go through `parseAccessNotes`: the decrypted value can hold several services' notes.
