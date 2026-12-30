# Community review corrections

This branch combines the features from PRs #168, #169, #171 and #172 with corrections to their review findings. It is based on main after PR #167. Review this combined PR before merging any of those source branches separately.

## Corrected behavior

- Launch notices target a selected community and an eligible service request, rather than broadcasting a global catalog change. Admins choose a named request; the server rechecks eligibility when sending. Notifications are queued only after an explicit admin action.
- Apartment matching uses both the stored street and unit label. Ambiguous matches do not assign a home.
- Concurrent address-request decisions atomically claim the pending request; a losing decision cannot create a home or overwrite the winner.
- Public street totals omit ambiguous addresses and dwelling identifiers. Price estimates include the per-charge fee calculation; unsupported charge schedules withhold estimates.
- Provider access to home notes requires an active service at that home. Retention uses lifecycle evidence rather than scheduled dates, and maintenance is disabled by default.

## Release prerequisites

Two additive migrations from the source PRs remain in this branch: service interest and community boundaries/address requests. Their fresh and upgrade schemas were checked against the committed references. This PR does not apply migrations to the shared database.

Before production release, provision `ACCESS_NOTES_ENCRYPTION_KEY` as a secret containing 32 random bytes in canonical base64. Never include the key in a PR, command argument or chat. Environments sharing the same database must use the same key. Do not replace an existing key without a ciphertext migration plan. The production build rejects absent or malformed keys before running migrations; that format check cannot prove cross-environment key identity.

(Superseded on December 30, 2026: deletion is now on for production; see `ISSUE_142.md`.) `ACCESS_NOTES_RETENTION_ENABLED` remains unset/off. Enabling it is a separate maintenance activation after the retention checks and operational lock limits have been reviewed. No live notifications, cleanup activation or production deployment is performed by this implementation task.

## Acceptance still open

This branch references, rather than closes, issues #127, #129, #142 and #143. Authenticated Preview acceptance remains necessary. Issue #129's complete instant-price Join flow is outside this repair. Issue #142 still needs the audited single-home admin view and per-resident/per-service special instructions, plus configured encryption and retention activation. Neighborhood launch notices are withheld until a matching accessible request destination is supported.
