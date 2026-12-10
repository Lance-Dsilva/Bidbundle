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
`purgeStaleAccessNotes` runs daily and clears notes on a home when all of these hold:
- the home has had at least one service;
- it has no active enrollment;
- it has no enrollment cancelled in the last 30 days;
- it has no visit dated in the last 30 days or later, and no open undated visit.
