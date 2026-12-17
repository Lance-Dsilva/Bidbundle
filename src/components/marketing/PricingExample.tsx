import pricingExample from "@/content/marketing/homepage-example.json";

/** Whole dollars as $187; anything with cents as $170.50. */
function money(cents: number) {
  const digits = cents % 100 === 0 ? 0 : 2;
  return new Intl.NumberFormat("en-US", { style: "currency", currency: pricingExample.currency, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(cents / 100);
}

function homesLabel(minHomes: number, maxHomes: number | null) {
  return maxHomes === null ? `${minHomes}+ homes` : `${minHomes}–${maxHomes} homes`;
}

/**
 * Illustrative all-in group prices (#118): what a resident pays per month,
 * with no other fees. Real prices come from provider quotes.
 */
export function PricingExample({ activeMinHomes }: { activeMinHomes?: number } = {}) {
  return (
    <div className="hero-example" role="group" aria-labelledby="pricing-example-title">
      <p className="example-label" id="pricing-example-title">Example · {pricingExample.service}</p>
      <dl className="example-tiers">
        {pricingExample.tiers.map((tier) => (
          <div key={tier.minHomes} className={tier.minHomes === activeMinHomes ? "is-active" : undefined} aria-current={tier.minHomes === activeMinHomes ? "true" : undefined}>
            <dt>{homesLabel(tier.minHomes, tier.maxHomes)}</dt>
            <dd><strong>{money(tier.monthlyAllInCents)}</strong><span> /month per home, all-in</span></dd>
          </div>
        ))}
      </dl>
      <p className="example-request">Service starts with the first homes at the 3–5 home price, and drops as the group grows.</p>
      <p className="example-note">Example pricing: one all-in monthly price per home, with no other fees. Your community’s price is set by real provider quotes.</p>
    </div>
  );
}
