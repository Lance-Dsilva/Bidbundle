# Issue 146: the app follows the community, resident and provider contracts

| Contract | In the app |
| --- | --- |
| The provider sells the service. Bundleen charges the card as its payment agent. | Sign-up, notices, payment history and Stripe's receipt name the provider ("Sold by …"). The card statement still shows Bundleen. The seller's name comes from the provider's company name. |
| The resident accepts the provider's contract. | Joining needs a ticked box. The sign-up records the seller's name, the terms version and the time. A database rule keeps them unchanged. No card can be saved without them. |
| The provider is paid after the resident's payment clears. | The 45-day promise is off. `PROVIDER_PAY_GUARANTEE=1` brings it back. |
| We tell the provider when a resident's payment fails. | One notice per bill. |
| Prices do not rise in the initial 90-day term. A lower price needs at least 7 days' notice. | `RecurringPlanMonth` keeps the lowest group price reached. A month counted late keeps last month's price. |
| The HOA does not choose a provider. Bundleen screens and presents one, and each resident decides. | For standard services only a Bundleen admin can award, on the Present a provider page. The HOA manager sees the prices but no button. |
| No revenue share, 90 days, 15 days' notice, insurance and indemnity terms. | The public pages, `/terms`, the board packet and its PDF, and the resident announcement. |
| A replacement provider needs the resident's own acceptance. | An admin sets the change. Residents are asked to join the new service, and its visits start on the day the old service ends. Nobody is moved for them. |

The terms are in `src/content/legal/resident-terms.ts` and at `/terms/residents`. Change
`RESIDENT_TERMS_VERSION` whenever the wording changes.

## Notices the terms promise

- **Yearly (B2.4).** On each anniversary of joining, a resident is told the service, how often, the price and how to cancel.
- **Changed terms (B6.2).** Set `UPCOMING_RESIDENT_TERMS` when a new version is decided, at least 30 days before it
  starts. The daily job tells every enrolled resident once, and the terms page shows it.

## Signed papers

Papers are signed outside the app. An administrator records them (`SignedPaper`): the HOA's agreement on the
community page, and the provider's agreement, promise to the HOA (Exhibit D), workers' compensation and W-9 on the
provider page. A record is permanent; a mistake is withdrawn.

- A provider can't be presented to residents until the first four are recorded and current (agreement 4.1). The W-9
  is asked for, because it is needed before the first payout, but doesn't block anything.
- The provider's visits stop when its recorded workers' compensation ends (4.4).
- The HOA's 90-day term: administrators are reminded 30, 15 and 3 days before it ends, and once it has ended (10.1).
  Nothing is switched off by itself, because residents may keep their own service (10.4). For an extension, record
  the agreement again with the new last day.

## Joining without an invitation

The HOA does not hand over a membership list, so a resident starts from the announcement: the
shared service page has an "Ask to join" form (address and email, `POST /api/community-address-requests`
with the community's public token). The answer never says whether a home is listed or lived in.
Bundleen staff approve the request on the community page, which adds the home if it is missing and
emails an invitation for that one home. If the invitation cannot be sent, the request stays waiting.

## Found by walking the whole journey

HOA set-up, provider approval, joining, visits, a reported problem, the monthly bill, a declined
card, the provider's payout and a refund were walked on a local copy with a stand-in for Stripe and
the maps service. Real Stripe and bundleen.com were not used. It led to these changes:

- Providers get a reminder to publish a service day that starts within 3 days. Until a day is
  published, residents get no reminder and photos can't be added.
- Staff see every monthly bill on the community's payments page, and an owner can refund a visit.
  Before, a monthly bill could be refunded only through a problem report made within 72 hours.
- The provider's earnings count monthly bills. They showed $0.
- An unpaid bill says "Total due", and a resident's service page no longer shows the provider's
  highest price as theirs.
