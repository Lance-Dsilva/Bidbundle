# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **HOA boards and community managers (primary for the public homepage).** Volunteer board members or a professional manager deciding whether to point residents to one home-services program. They read the homepage, then the board packet, then bring it to a board meeting. Their job: offer residents something useful without the HOA running a vendor program, collecting money or fielding complaints.
- **Residents (homeowners).** Join recurring services for their home inside their community. They care that the visit happens, the bill matches the agreed price, and problems get fixed. Pool owners are not price-hooked; reliability is what makes them switch.
- **Local service providers.** Pool techs, gardeners and, later, car-wash operators who want dense routes (many homes on one street) and customers they did not pay to acquire.

## Product Purpose

Bundleen runs a community's recurring home services: vetted local pros, one route day per street, and residents pay after each completed visit. Success is a high share of homes in an HOA joined to each service, several services per home, few missed visits and fast problem resolution.

## Positioning

The HOA's home-services program, run by an agent. Residents will talk to a Bundleen agent about their visits: the day before it asks whether the provider can come tomorrow, residents confirm or reschedule into the provider's next route day, ask "did my gardener come?" and see before/after photos, and report a problem ("my pool isn't clean"), which opens a ticket. Group pricing from route density is real but secondary; reliability and zero admin for the board lead.

## Operating Context

HOA board meetings, board packets (`/hoa/pilot`), resident announcement emails and newsletters, community onboarding (`/community-onboarding`). Residents act in the authenticated app; providers on their own app pages.

## Capabilities and Constraints

- Live or launching: pool care (weekly) and gardener (every two weeks), launching first in California. Other services are "coming soon" with an "I'm interested" sign-up, driven by `src/content/marketing/service-catalog.json`.
- Car wash: not a Bundleen service yet. Shown only as coming soon with interest capture.
- Exists today: before/after visit photos (required for pool by default), support tickets with a service-quality category and admin-approved AI drafts, an in-app AI assistant (text panel and voice) with scoped data tools, group price bands from provider quotes, pay-after-visit billing in Stripe test mode.
- Planned, not live: the visit agent flows (day-before confirmation, reschedule into route days, photo answers in conversation, problem report to ticket) and texting/SMS. The homepage must label these as the planned pilot experience, never as available now.
- Prices are illustrative until real provider quotes exist; one all-in monthly price per home.
- Homepage audience: HOA boards. Residents and providers have their own pages (`/residents`, `/providers`) built from the same landing component.

## Brand Commitments

- Name: Bundleen. Company mark: the shared `BundleenCompanyIcon` component.
- Voice: plain, specific, calm; short sentences; no hype.
- Marketing copy must not invent customer numbers, quotes, counts or testimonials. Illustrative scenes are disclosed as AI-generated in the footer.

## Evidence on Hand

- Service catalog and statuses: `src/content/marketing/service-catalog.json`.
- Illustrative pool price bands: `src/content/marketing/homepage-example.json` (example only, labeled as such).
- Planned pilot terms (join or cancel any time, pay monthly after completed visits, problem within 48 hours fixed or not charged).
- Two illustrative AI-generated scenes in `public/marketing/homepage-v5/`.
- No customers, testimonials, press, case studies or real usage numbers yet. Do not fabricate them.

## Product Principles

1. Reliability over discount: lead with "it gets done", not "it's cheaper".
2. Zero work for the HOA: the board approves, Bundleen runs it.
3. Show the mechanism, label what is planned: never claim a capability before it is live.
4. Density is the product: one route day per street, more services per home.

## Accessibility & Inclusion

Keyboard and screen-reader access across the public pages (skip link, native disclosures, menu focus return), works at phone width, respects reduced motion. Target WCAG 2.2 AA.
