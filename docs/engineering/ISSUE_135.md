# Issue 135 — HOA homepage redesign (route day)

Issue: https://github.com/Lance-Dsilva/Bidbundle/issues/135

## Owner decisions this change follows

- Lead message: an agent-first homepage. The resident text agent is shown and **labelled as planned for the pilot**; it is not live.
- Audience: HOA boards (the `/` page). Residents and providers pages keep the current look and copy.
- Car wash appears as **Coming soon** with an "I'm interested" button.
- Earlier owner decisions stay as they were: pool care and a gardener launch first in California, the all-in example pricing, the five FAQ answers, the four onboarding steps and the planned pilot terms.

The issue text predates some of these decisions (for example, it proposes a different hero line and pool care alone at launch). Where they differ, this change follows the later decisions above.

## Revision after owner review

- **Routes are per service.** A pool route serves only homes with a pool, and the gardener runs a separate route. The hero headline, metadata, catalog heading and closing heading no longer say "one route day" for mixed services.
- **Interactive.** In the example street, a visitor picks a service and taps homes to add or remove them. The route line joins only the homes on that service. For pool care, the example price card highlights the band the route has reached (`aria-current`). Car wash shows no route while it is coming soon.
- **Colors.** The page uses the existing landing palette (paper, ink green, teal). The earlier asphalt-and-yellow look is removed, and the header is back to its original colors.

## What changed

- `src/components/marketing/RoutePlanner.tsx` (client) holds the interactive example street and the tier highlight. `PricingExample` takes an optional `activeMinHomes`.
- `src/components/marketing/RouteDayHome.tsx` is the new HOA page body. It includes the example street, an example agent conversation (marked planned), the service catalog, the board benefits, the price-density story, the steps, the FAQ and the start band.
- `src/app/route-day.css` holds the styles, all scoped to `.landing-shell.audience-hoa`.
- The fonts are Overpass and Big Shoulders Stencil (OFL), self-hosted under `src/assets/fonts`.
- `src/components/marketing/AudienceLanding.tsx` renders `RouteDayHome` for the HOA audience. The header, footer and mobile menu are unchanged and shared.
- `src/content/marketing/service-catalog.json` adds `car_wash` as `coming_soon`. Interest capture already works for any catalog key.
- `ServiceCatalog` now shows the status after the service name and uses a new heading. It renders on the HOA page only.
- Tests stub `next/font/local` (`tests/stubs/next-font-local.ts`), because it only exists inside Next's compiler.
- Design records: `PRODUCT.md`, `DESIGN.md`, `.impeccable/design.json` and the surface brief `.impeccable/surfaces/src-app-page-tsx.md`.

## Truth boundaries

- No customer counts, ratings or quotes. The route, stop times and conversation are captioned as examples.
- The agent, SMS and day-before confirmation are **not built**. The page says "Planned for the pilot" wherever it describes them. Credits and redos in the pilot are decided by a person.
- No schema, API, payment or flag changes.

## Verification

- `npm test`: 4861 passed, 0 failed (11 skipped). This includes 7 new tests in `tests/homepage.test.tsx`; 6 of them fail on `main`, and the seventh is a guard that passes on both. The interaction tests click service tabs and homes, then check the route stays single-service and the right price band is marked.
- `npm run typecheck`: clean.
- `npx next build`: exit 0.
- No horizontal overflow at 320, 390, 768, 1280 or 1440 CSS px. Desktop and mobile full-page screenshots were checked, and the service tabs and home toggles were clicked in a real browser.
- `impeccable detect`: no warnings on the changed files (25 advisories: font sizes not on DESIGN.md's short type scale). The finish review (run inline) found 5 issues: an eyebrow kicker, status kickers, a hard button shadow, a one-sided bar and a mobile wrap. All 5 were fixed and verified on recaptured screenshots.
- Known gap: the before/after "photos" in the example conversation are simple drawings, not photographs.
