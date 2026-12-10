/**
 * A resident's all-in price for a standard service (#122 part 2).
 *
 * provider price = the rate card's price for the group size + the resident's options
 * total           = provider price + Bundleen's fee (#137, priceCharge)
 *
 * Owner decision: service starts even with 1–2 homes, at the 3–5 home price.
 * All amounts are integer cents. Nothing here charges anyone.
 */
import { priceCharge, type FeeConfig } from "@/lib/resident-price";
import { NEIGHBOR_TIER_LABELS } from "@/lib/service-templates/display";
import { providerPriceCents } from "@/lib/service-templates/pricing";
import { MIN_GROUP_HOMES, type RateCard, type ServiceTemplate } from "@/lib/service-templates/schema";

export type ResidentQuote = {
  /** Homes the price is for, including this resident's home. */
  homeCount: number;
  tierLabel: string;
  priceUnit: ServiceTemplate["priceUnit"];
  providerCents: number;
  feeCents: number;
  totalCents: number;
};

export function residentQuote(
  template: ServiceTemplate,
  rateCard: RateCard,
  homeCount: number,
  answers: Record<string, string>,
  feeConfig: FeeConfig,
): ResidentQuote {
  if (!Number.isSafeInteger(homeCount) || homeCount < 1) throw new RangeError("A quote needs at least one home");
  // 1–2 homes are priced as the smallest group (owner decision).
  const price = providerPriceCents(template, rateCard, Math.max(homeCount, MIN_GROUP_HOMES), answers);
  const charge = priceCharge(price.providerCents, feeConfig);
  return {
    homeCount,
    tierLabel: NEIGHBOR_TIER_LABELS[price.tierKey],
    priceUnit: template.priceUnit,
    providerCents: charge.providerCents,
    feeCents: charge.feeCents,
    totalCents: charge.totalCents,
  };
}

/** The baseline answers (the cheapest home), for a "from" price before the resident answers. */
export function baselineAnswers(template: ServiceTemplate) {
  return Object.fromEntries(template.priceQuestions.map((question) => [question.key, question.answers.find((answer) => answer.baseline)!.key]));
}
