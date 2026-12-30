# Issue 132: report a problem visit

Rule: a resident reports a problem within 72 hours of a completed visit, with a photo (the product owner chose 72 hours; the issue says 48). The provider has 48 hours from the report to fix it. If it does not, the visit is not charged.

Everything stays behind `SERVICE_QUALITY_INTAKE=1`. This change does not switch it on.

## How it works

- **Report.** `POST /api/hoa/visits/:id/quality` takes the form and the photo together. The visit is checked before the upload and again under its lock. The photo is deleted if the report is not saved. For a standard service the problem must be one of the `validComplaints` frozen with the award. The form also lists `notComplaints`, which every template now has.
- **Fix.** The provider gets an email with the deadline and picks a day at `/app/provider/quality`. That creates the existing free redo visit.
- **Outcome.** `reconcileQualityResolution` runs in the daily job before billing. A return visit counts by when it was completed, not by when the job ran. If it was not completed within 48 hours, the report becomes `not_charged` and an unfinished return visit is cancelled.
- **Support.** An administrator can close a report as not covered (`declined`, billed as usual) or choose no charge. No charge on an unbilled visit needs no refund. A visit that is already paid still uses the refund flow.
- **Billing.** A month's bill waits while any of its visits has an open report. A `not_charged` visit is on the bill as 0 cents.

## Database

`20261230110000_problem_visit_fix_window` adds `complaint` and `fixDueAt`, two outcomes, and checks that: a bill is not sealed while a report is open, a `not_charged` visit is never charged, and nobody can mark a visit `not_charged` early or after it was billed (an administrator's choice of no charge is the exception to the wait).

## Limits

- The automatic rule covers visits on monthly or per-visit plans. A one-time visit paid at completion still needs an administrator and a refund.
- Damage is not in the lists, because a return visit does not fix it. The form sends those residents to Support.
- Not checked: signed-in pages in a browser or on a phone, real emails, and real photo storage.
