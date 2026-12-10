import { calculateQuoteBreakdown } from "@/lib/bid-pricing";

type QuotePrice = {
  priceLadder?: import("@/lib/price-ladder").PriceLadderTier[];
  perHomeCents?: number | null;
  amountCents: number;
  currency: string;
  pricingBasis: "total" | "per_home" | "per_visit" | "rate_card";
  /** Labelled rate-card prices (#122), built on the server from the request's template. */
  rateCardSummary?: { priceUnit: "per_home_per_month" | "per_home_per_visit"; tiers: { label: string; cents: number }[]; options: { label: string; cents: number }[] } | null;
  homeCount?: number;
  totalOccurrences?: number;
  poolQuote?: unknown;
  poolSnapshot?: unknown;
};

function currencyAmount(cents: number, currency: string): string {
  return new Intl.NumberFormat(undefined, {
    style: "currency", currency: currency.toUpperCase(),
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  }).format(cents / 100);
}

/** Shown with every provider price so Bundleen's fee is never hidden (#137). Worded for any reader. */
export const FEE_NOTE = "Provider’s price. Bundleen’s fee is added to each resident’s share and shown before anyone joins.";

/** The stored whole-job price is authoritative; averages are display-only. */
export function BidPrice({ bid, homeCount, totalOccurrences }: {
  bid: QuotePrice;
  homeCount?: number;
  totalOccurrences?: number;
}) {
  if (bid.pricingBasis === "rate_card") {
    const summary = bid.rateCardSummary;
    const unit = summary?.priceUnit === "per_home_per_visit" ? "per home per visit" : "per home per month";
    if (!summary) return <p className="text-xs">Rate card unavailable. Refresh before comparing.</p>;
    return <div className="space-y-1 text-xs" style={{ color: "var(--ink-700, #334e68)" }}>
      <p className="font-semibold">Provider’s rate card ({unit})</p>
      <ul>{summary.tiers.map((tier) => <li key={tier.label}>{tier.label}: <strong>{currencyAmount(tier.cents, bid.currency)}</strong></li>)}</ul>
      {summary.options.length > 0 && <ul>{summary.options.map((option) => <li key={option.label}>{option.label}: +{currencyAmount(option.cents, bid.currency)}</li>)}</ul>}
      <p>The price never rises as more homes join.</p>
      <p>{FEE_NOTE}</p>
    </div>;
  }
  if (bid.priceLadder?.length && bid.pricingBasis === "per_home" && bid.perHomeCents != null) return <div className="space-y-1 text-xs"><p><strong>{currencyAmount(bid.perHomeCents, bid.currency)}</strong> per home for the full service term</p><p>{currencyAmount(bid.amountCents, bid.currency)} total for the locked enrolled homes. Provider-backed group price.</p><p>{FEE_NOTE}</p></div>;
  if (bid.pricingBasis !== "total") {
    return (
      <div className="space-y-1 text-xs" style={{ color: "var(--ink-700, #334e68)" }}>
        <p><strong>{currencyAmount(bid.amountCents, bid.currency)}</strong> {bid.pricingBasis === "per_home" ? "per home" : "per visit"} ({bid.currency.toUpperCase()}, original quote)</p>
        <p className="font-semibold" style={{ color: "#92400e" }}>Legacy unit quote — not comparable to whole-job totals.</p>
      </div>
    );
  }

  const homes = homeCount ?? bid.homeCount;
  const visits = totalOccurrences ?? bid.totalOccurrences;
  if (bid.poolQuote || bid.poolSnapshot) {
    return <div className="space-y-1 text-xs" style={{ color: "var(--ink-700, #334e68)" }}>
      <p><strong>{currencyAmount(bid.amountCents, bid.currency)}</strong> whole-job term total ({bid.currency.toUpperCase()})</p>
      <p>Monthly prices vary by pool tier. See the tier comparison for each home&apos;s exact monthly and full-term price.</p>
      <p>{FEE_NOTE}</p>
    </div>;
  }
  const breakdown = calculateQuoteBreakdown(bid.amountCents, homes, visits);
  return (
    <div className="space-y-1 text-xs" style={{ color: "var(--ink-700, #334e68)" }}>
      <p><strong>{currencyAmount(bid.amountCents, bid.currency)}</strong> whole-job total ({bid.currency.toUpperCase()})</p>
      <p>{FEE_NOTE}</p>
      {breakdown.perHomeCents !== null ? (
        <p>≈ {currencyAmount(breakdown.perHomeCents, bid.currency)} per home for the full job</p>
      ) : null}
      {breakdown.perHomeVisitCents !== null ? (
        <p>≈ {currencyAmount(breakdown.perHomeVisitCents, bid.currency)} per home per visit</p>
      ) : null}
      {breakdown.perHomeVisitCents !== null ? (
        <p>{homes} {homes === 1 ? "home" : "homes"} × {visits} {visits === 1 ? "visit" : "visits"} each. Averages are approximate.</p>
      ) : breakdown.perHomeCents !== null ? <p>Average is approximate.</p> : null}
    </div>
  );
}

/** No deadline exceptions: old unit quotes need a fresh whole-job offer. */
export function LegacyBidNotice({ requestStatus }: { requestStatus?: string }) {
  return (
    <p className="mt-2 text-xs leading-relaxed" style={{ color: "#92400e" }}>
      This unit-priced quote cannot be newly awarded.{" "}
      {requestStatus === "open_for_bids"
        ? "The provider must resubmit a whole-job total before bidding closes."
        : requestStatus === "bidding_closed"
          ? "Bidding is closed. The manager must open a new request to obtain a whole-job total."
          : "If bidding is open, the provider must resubmit a whole-job total. If bidding is closed, the manager must open a new request."}
    </p>
  );
}
