/**
 * A resident's all-in price for a standard service (#122 part 2, #118).
 *
 * provider price = the rate card's price for the group size + the resident's options
 * total           = provider price + Bundleen's fee + sales tax (#137, priceCharge)
 *
 * This is the one calculation for every resident price: the join card, the price
 * at each group size, and (part 3) every bill. `lines` itemise it and always add
 * up to `totalCents`. Card processing is paid from Bundleen's fee; there are no
 * other fees. Sales tax always has its own line (#145). It is $0.00: a provider is
 * presented only where the service is known not to be taxed (sales-tax.ts).
 *
 * Owner decision: service starts even with 1–2 homes, at the 3–5 home price.
 * All amounts are integer cents. Nothing here charges anyone.
 */
import { priceCharge, type FeeConfig } from "@/lib/resident-price";
import { NEIGHBOR_TIER_LABELS } from "@/lib/service-templates/display";
import { providerPriceCents } from "@/lib/service-templates/pricing";
import { CADENCE_ANSWERS, FREQUENCY_QUESTION, MIN_GROUP_HOMES, NEIGHBOR_TIERS, type Cadence, type NeighborTierKey, type RateCard, type ServiceTemplate } from "@/lib/service-templates/schema";

export type QuoteLine = { kind: "tier" | "option" | "fee" | "tax"; label: string; cents: number };

export type ResidentQuote = {
  /** Homes the price is for, including this resident's home. */
  homeCount: number;
  tierKey: NeighborTierKey;
  tierLabel: string;
  priceUnit: ServiceTemplate["priceUnit"];
  providerCents: number;
  feeCents: number;
  totalCents: number;
  /** Provider tier price, each paid option, Bundleen's fee, then sales tax. Sums to totalCents. */
  lines: QuoteLine[];
  /**
   * Per-visit services with a resident-chosen frequency (#128): visits a year for
   * the chosen frequency and the resulting average month, rounded to the cent.
   * Bills charge the visits actually done; this is the estimate shown before joining.
   */
  visitsPerYear: number | null;
  monthlyEstimateCents: number | null;
};

export type TierQuote = Omit<ResidentQuote, "homeCount"> & { minHomes: number; maxHomes: number | null };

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
  const tierLabel = NEIGHBOR_TIER_LABELS[price.tierKey];
  const lines: QuoteLine[] = [
    { kind: "tier", label: `Provider price for ${tierLabel}`, cents: price.tierCents },
    ...price.adjustments.map((option) => ({ kind: "option" as const, label: option.label, cents: option.cents })),
    { kind: "fee", label: "Bundleen fee", cents: charge.feeCents },
    { kind: "tax", label: "Sales tax", cents: charge.taxCents },
  ];
  if (lines.reduce((sum, line) => sum + line.cents, 0) !== charge.totalCents) throw new RangeError("Quote lines do not add up");
  const chosen = template.frequency.cadence === "resident_choice" ? CADENCE_ANSWERS[answers[FREQUENCY_QUESTION] as Cadence] : undefined;
  if (template.frequency.cadence === "resident_choice" && !chosen) throw new RangeError("Choose how often");
  const visitsPerYear = chosen?.visitsPerYear ?? null;
  return {
    homeCount,
    tierKey: price.tierKey,
    tierLabel,
    priceUnit: template.priceUnit,
    providerCents: charge.providerCents,
    feeCents: charge.feeCents,
    totalCents: charge.totalCents,
    lines,
    visitsPerYear,
    monthlyEstimateCents: visitsPerYear === null ? null : Math.round((charge.totalCents * visitsPerYear) / 12),
  };
}

/** The same home's all-in price at every group size, smallest group first. */
export function residentTierQuotes(
  template: ServiceTemplate,
  rateCard: RateCard,
  answers: Record<string, string>,
  feeConfig: FeeConfig,
): TierQuote[] {
  return NEIGHBOR_TIERS.map((tier) => {
    const { homeCount: _homeCount, ...quote } = residentQuote(template, rateCard, tier.minHomes, answers, feeConfig);
    return { ...quote, minHomes: tier.minHomes, maxHomes: tier.maxHomes };
  });
}

export type AnswerPrice = {
  /** All-in amount this answer adds per price unit, against the question's base answer. 0 for the base. */
  addsCents: number;
  /** Frequency answers of a resident-chosen frequency: the monthly estimate at that frequency. */
  monthlyEstimateCents?: number;
};

/**
 * What each answer adds to the resident's all-in price over the question's base
 * (first) answer (#118 follow-up), shown next to each choice. Each answer is priced
 * with the resident's other answers as chosen, through residentQuote, so Bundleen's
 * fee and its minimum are included. Switching between two non-base answers changes
 * the total by the difference of their amounts.
 * A resident-chosen frequency adds no price per visit; its answers show the
 * monthly estimate at that frequency instead.
 */
export function answerPrices(
  template: ServiceTemplate,
  rateCard: RateCard,
  homeCount: number,
  answers: Record<string, string>,
  feeConfig: FeeConfig,
): Record<string, Record<string, AnswerPrice>> {
  const total = (with_: Record<string, string>) => residentQuote(template, rateCard, homeCount, with_, feeConfig);
  return Object.fromEntries(template.priceQuestions.map((question) => {
    const base = question.answers.find((answer) => answer.baseline)!.key;
    const baseTotal = total({ ...answers, [question.key]: base }).totalCents;
    const isFrequency = template.frequency.cadence === "resident_choice" && question.key === FREQUENCY_QUESTION;
    return [question.key, Object.fromEntries(question.answers.map((answer) => {
      const quote = total({ ...answers, [question.key]: answer.key });
      return [answer.key, isFrequency
        ? { addsCents: quote.totalCents - baseTotal, monthlyEstimateCents: quote.monthlyEstimateCents! }
        : { addsCents: quote.totalCents - baseTotal }];
    }))];
  }));
}

/** The baseline answers (the cheapest home), for a "from" price before the resident answers. */
export function baselineAnswers(template: ServiceTemplate) {
  return Object.fromEntries(template.priceQuestions.map((question) => [question.key, question.answers.find((answer) => answer.baseline)!.key]));
}
