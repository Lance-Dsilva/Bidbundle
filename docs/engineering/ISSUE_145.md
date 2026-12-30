# Issue 145: sales tax on standard services

- `src/lib/sales-tax.ts` holds one rule per state and service, each with its source. California pool care and gardening are recorded as not taxed.
- **No rule means no provider.** `awardBid` refuses a standard service in an HOA whose state has no rule for it, and "Present a provider" says why. This covers every other state, and pest control in California.
- Every quote has a "Sales tax" line, and so do both payment histories and the monthly receipt notice. It is $0.00, because only untaxed services can be presented. Stripe's own receipt shows the total only.
- The rules rest on the scopes in `service-templates.json`: pool chemicals are included in the monthly price, and planting is not offered. A test holds them to that.

## Before a taxed service or state

Add the tax to `priceCharge` callers, the stored payment rows (`amountCents` is the provider's price plus Bundleen's fee today) and the consent text, then allow a taxable rule. The tax line in the payment histories must then read the stored amount.

## Still open

Written advice from CDTFA, including on Bundleen's fee. The rules rest on published guidance until the reply arrives.
