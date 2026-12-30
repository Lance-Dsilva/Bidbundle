# Issue 135: change a service's homepage status without a code change

- `src/content/marketing/service-catalog.json` holds each service's name, description and default status. A row in `ServiceCatalogStatus` replaces the default.
- An admin sets the status at `/app/admin/service-interest`. The change goes to the admin log and refreshes the homepage at once.
- Only services with a template (scope and price questions) can be set to launching or live.
- `src/lib/server/service-status.ts` is the only reader of current statuses: homepage, "I'm interested", address prices, shared HOA pages and launch notices.
- The homepage is static and refreshes hourly. A build without a database uses the defaults. After that, a failed refresh keeps the last good page.
- The live homepage at `/` is the static 3D page in `public/bundleen-home`. "See all services" there opens a list from `GET /api/service-interest` (cached for a minute). The React homepage behind it is not reachable at `/`.
- Changing a status sends no messages; launch notices stay a separate click.
- The issue asked for "Live in [HOA name]". Cards say "Live", because naming an HOA needs that HOA's consent.
