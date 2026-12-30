# Issue 146: the app follows the HOA pilot contracts

| Contract | In the app |
| --- | --- |
| The provider sells the service. Bundleen charges the card as its payment agent. | Sign-up, notices, payment history and Stripe's receipt name the provider ("Sold by …"). The card statement still shows Bundleen. The seller's name comes from the provider's company name. |
| The resident accepts the provider's contract. | Joining needs a ticked box. The sign-up records the seller's name, the terms version and the time. A database rule keeps them unchanged. No card can be saved without them. |
| The provider is paid after the resident's payment clears. | The 45-day promise is off. `PROVIDER_PAY_GUARANTEE=1` brings it back. |
| We tell the provider when a resident's payment fails. | One notice per bill. |
| Prices do not rise in the pilot. A lower price needs at least 7 days' notice. | `RecurringPlanMonth` keeps the lowest group price reached. A month counted late keeps last month's price. |
| The HOA does not choose a provider. Bundleen screens and presents one, and each resident decides. | For standard services only a Bundleen admin can award, on the Present a provider page. The HOA manager sees the prices but no button. |
| No revenue share, 90 days, 15 days' notice, insurance and indemnity terms. | The public pages, `/terms`, the board packet and its PDF, and the resident announcement. |
| A replacement provider needs the resident's own acceptance. | An admin sets the change. Residents are asked to join the new service, and its visits start on the day the old service ends. Nobody is moved for them. |

The terms are in `src/content/legal/resident-terms.ts` and at `/terms/residents`. Change
`RESIDENT_TERMS_VERSION` whenever the wording changes.

Not built yet: the yearly reminder of the service, the price and how to cancel (terms B2.4).
