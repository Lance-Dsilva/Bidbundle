# Issue 124 — Resident announcement kit

Issue: https://github.com/Lance-Dsilva/Bidbundle/issues/124

## Scope

Built: a per-community, per-service kit with three parts, generated from community and service-template data.

- **Email / newsletter text** (subject + body) written as an optional resident program, not an HOA vendor contract.
- **Printable flyer** (letter size, prints alone via `@media print`) with a QR code and the same link as plain text.
- **Short neighborhood post** for Facebook groups or Nextdoor, capped at `ANNOUNCEMENT_POST_MAX_LENGTH` (600 characters).

All three name the service, explain the group price with the `NEIGHBOR_TIERS` bands (no prices, percentages or counts), say "starts at 3 homes" (`MIN_GROUP_HOMES`) and carry the link. Paying after completed visits is labelled planned. Resident questions go to `support@bundleen.com` (`ANNOUNCEMENT_SUPPORT_EMAIL`).

Pages:

- Manager: `/app/hoa/announcement-kit?community=<id>&service=<serviceKey>` (nav link "Resident announcement"). Community choices come from the manager's own active assignments.
- Admin: `/app/admin/communities/<communityId>/announcement-kit?service=<serviceKey>` (linked from the admin community page).

Code:

- `src/lib/announcement-kit.ts` — pure builder (`buildAnnouncementKit`, `announcementKitText`). Unknown service throws.
- `src/lib/server/announcement-kit.ts` — `getAnnouncementKit(user, communityId, serviceKey)`: authorization via `requireAmenityManager` (active `hoa_manager`/`hoa_team` of this exact HOA, or an admin with an access level), reads `HoaProfile.displayName` (falls back to `Community.name`), the community share token and the sharing flag; returns the kit with a QR SVG or a not-ready state.
- `canonicalCommunityUrl(token)` in `src/lib/server/public-request-sharing.ts` — same origin rules as `canonicalShareUrl` (configured `BUNDLEEN_APP_URL`, https only, never the Host header) plus a token shape check.
- `src/components/hoa/AnnouncementKit.tsx` (+ `AnnouncementKitActions.tsx` client copy/print buttons).

## Owner defaults

1. When `PUBLIC_REQUEST_SHARING` is off or the community has no `CommunityPublicShare`, the kit shows a "not ready" state with no link or QR code and tells the manager to share a service request first. The kit never creates share tokens or publishes anything.
2. Services come from `SERVICE_TEMPLATES` (only pool care today); new templates appear in the kit automatically.

## Link choice

Residents land on the community public page `/c/<communityToken>`. The choice lives in one place (`getAnnouncementKit` → `canonicalCommunityUrl`) so the address sign-up / instant-price page (#117) can replace it without changing the wording.

## Deferred

- **Recording the manager's approval with a date** (acceptance criterion 2, second half). It needs a new table, which requires a migration and Lance's sign-off. Follow-up issue. Today the page is a preview; nothing is sent from Bundleen.
- The wording is a draft: the manager preview shows the board packet's "Draft — pending legal review" marker. The resident-facing text itself never includes that marker.

## Verification

- `tests/announcement-kit.test.ts`, `tests/announcement-kit-server.test.ts`, `tests/announcement-kit-page.test.tsx` — 45 tests, failing before implementation (modules missing), passing after.
- Wording rules mirror `tests/homepage.test.tsx`: no `\d+%`, `$\d` or star ratings, no banned phrases, no leftover `[` placeholders.
- No schema or migration changes, no new dependencies (`qrcode` was already used by the request flyer).

## Review follow-up

- Resident text no longer says enrollment is open ("can now sign up", "is open to residents"). A community page can exist while this service is still gathering homes, closed or full, so the kit says Bundleen "is offering an optional program" and points to the page to see details and join when enrollment opens.
- Dropped "the association does not share your contact details": HOA invitations use resident emails. The board packet's sample announcement still has that sentence and needs the same legal review.
- "Terms are shared before you commit" became "You review the details and maximum price before you join", which is what enrollment shows today.
- The schedule label falls back gracefully for a cadence the kit doesn't know yet, and labels `resident_choice` ("You choose how often") ahead of the gardener template (#155), so merging #155 does not break the type check.

Manager review correction: readiness also requires a currently visible shared optional request matching the selected service category, using the public community page status filters and first 100 request limit. A retained community token or a different service alone does not produce a sendable kit. No flags, writes or schema changes. Approval-date recording remains outstanding.
