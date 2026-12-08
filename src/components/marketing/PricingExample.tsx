import pricingExample from "@/content/marketing/homepage-example.json";

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: pricingExample.currency,
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

function homesLabel(minHomes: number, maxHomes: number | null) {
  return maxHomes === null ? `${minHomes}+ homes` : `${minHomes}–${maxHomes} homes`;
}

/** Illustrative group price tiers; real prices come from provider quotes. */
export function PricingExample() {
  return (
    <div className="hero-example" aria-labelledby="pricing-example-title">
      <p className="example-label" id="pricing-example-title">Example · {pricingExample.service}</p>
      <dl className="example-tiers">
        {pricingExample.tiers.map((tier) => (
          <div key={tier.minHomes}>
            <dt>{homesLabel(tier.minHomes, tier.maxHomes)}</dt>
            <dd><strong>{money.format(tier.monthlyCents / 100)}</strong><span> /month per home</span></dd>
          </div>
        ))}
      </dl>
      <p className="example-request">Service starts at {pricingExample.startHomes} homes. The price drops as more neighbors join.</p>
      <p className="example-note">Example pricing. Your community’s price is set by real provider quotes.</p>
    </div>
  );
}
