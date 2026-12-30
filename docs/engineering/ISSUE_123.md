# Issue #123: board packet page and PDF for HOA boards

Stage: in review as a draft PR from branch `rafayelmirijanyan1997/issue-123-board-packet` (based on `origin/main` 5defdd8). The legal text stays a placeholder until counsel reviews it, so the issue stays open after this PR merges.

> Update (#146): the packet now lives at `/hoa/board-packet`, and `/hoa/pilot` redirects there. The agreement is called the "Bundleen Community Service Agreement" with an initial 90-day term, and the text is final. `tests/public-wording.test.ts` keeps the earlier wording off public pages.

## What ships

- `/hoa/pilot`: a public, statically rendered page with the board packet. The sections are a one-page overview, the pilot agreement, a sample resident announcement, a sample insurance certificate and the reserve share note.
- `/hoa/pilot/board-packet.pdf`: a public GET that returns the same content as one PDF (`attachment; filename="bundleen-board-packet.pdf"`, `Content-Security-Policy: sandbox`, `nosniff`). It runs on the Node runtime and renders once per server instance.
- Links: a new homepage FAQ, "What do we bring to our board?", which links to `/hoa/pilot`. `AudienceLanding` FAQ items now take an optional `link`, and pages without one render as before. The community onboarding page also links to `/hoa/pilot`.

## Decisions

- **Single source.** `src/content/marketing/board-packet.ts` feeds both the page and the PDF, so the two cannot drift.
- **Draft marker.** Every legal section (agreement, announcement, certificate and reserve share) shows "Draft — pending legal review" on the page. The PDF prints the marker in the header of every page. Per the acceptance criteria, legal text stays a placeholder until counsel reviews it.
- **No invented facts.** There are no customer numbers, quotes, counts, rates or prices. The insurance certificate is labelled SAMPLE and uses bracketed placeholders, with no real insurer, policy or name. The reserve share is described as "planned", in line with the homepage `plannedTerms`. It is paid from Bundleen's fee and only if offered in writing. No percentage is hardcoded; the owner's 2% cap from #137 is deliberately not published.
- **Black-and-white printing.** The PDF uses only `#000000` fill and stroke. It uses the bundled Noto fonts (`src/assets/fonts/board-minutes`), and each section starts on its own page.
- **Deployment.** `next.config.mjs` `outputFileTracingIncludes` lists `/hoa/pilot/board-packet.pdf`, so Vercel deploys the fonts. The build's `route.js.nft.json` was checked and includes both font files.
- **Middleware.** `src/middleware.ts` protects only `/app`, `/auth/continue`, `/get-started/profile` and some `/api/*` paths, so both URLs are public.
- **Homepage test.** The FAQ disclosure count assertion now expects 5 on the HOA page and 4 on the others.

## Verification

- New tests: `tests/board-packet-pdf.test.ts`, `tests/board-packet-page.test.tsx` (page and onboarding link), `tests/board-packet-route.test.ts`, plus a new `describe` in `tests/homepage.test.tsx`. Before the implementation, the three new files failed to import and 2 homepage tests failed. After it, the 4 files have 50/50 passing.
- `npm run typecheck`: passed.
- `npm test`: 4293 passed, 2 skipped, 0 failed (271 files passed, 1 skipped).
- `bash scripts/preflight.sh`: exit 0, with no new failures (baseline failures: 0) and a passing production compile. `/hoa/pilot` is prerendered as static.

## Open before publishing

- Counsel must review the final legal text: the pilot agreement, the indemnification wording, the additional-insured requirement and the reserve share. Remove `legalDraft` and the marker only after that review.
- The sample announcement keeps `[community link]` and `[support contact]` as placeholders.
