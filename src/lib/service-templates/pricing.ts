/**
 * Provider price for one home from a service template and a rate card (#121).
 *
 * providerCents = tier price for the group size + fixed price for each answer.
 * This is the provider's price only. The resident's all-in price adds Bundleen's
 * fee on top with the #137 helpers (priceCharge in src/lib/resident-price.ts).
 */
import { MIN_GROUP_HOMES, NEIGHBOR_TIERS, MAX_PRICE_CENTS, pricedQuestions, type RateCard, type ServiceTemplate } from "@/lib/service-templates/schema";

export function neighborTierFor(homeCount: number) {
  if (!Number.isSafeInteger(homeCount) || homeCount < 0) throw new RangeError("Home count must be a whole number");
  return NEIGHBOR_TIERS.find((tier) => homeCount >= tier.minHomes && (tier.maxHomes === null || homeCount <= tier.maxHomes)) ?? null;
}

export function providerPriceCents(
  template: ServiceTemplate,
  rateCard: RateCard,
  homeCount: number,
  answers: Record<string, string>,
) {
  if (rateCard.serviceKey !== template.serviceKey) throw new RangeError("Rate card is for another service");
  const tier = neighborTierFor(homeCount);
  if (!tier) throw new RangeError(`A group needs at least ${MIN_GROUP_HOMES} homes`);

  const asked = new Set(template.priceQuestions.map((question) => question.key));
  const unknown = Object.keys(answers).find((question) => !asked.has(question));
  if (unknown) throw new RangeError(`Unknown price question: ${unknown}`);

  let adjustmentCents = 0;
  // One entry per non-baseline answer, in question order: the options a resident pays for.
  const adjustments: Array<{ questionKey: string; answerKey: string; label: string; cents: number }> = [];
  const priced = new Set(pricedQuestions(template).map((question) => question.key));
  for (const question of template.priceQuestions) {
    const answer = question.answers.find((option) => option.key === answers[question.key]);
    if (!answer) throw new RangeError(`Answer needed for: ${question.label}`);
    if (!priced.has(question.key)) continue;
    if (!answer.baseline) {
      const price = rateCard.adjustmentCents[question.key]?.[answer.key];
      if (!Number.isSafeInteger(price) || price < 0 || price > MAX_PRICE_CENTS) throw new RangeError("Rate card is missing a valid price for this answer");
      adjustmentCents += price;
      adjustments.push({ questionKey: question.key, answerKey: answer.key, label: `${question.label}: ${answer.label}`, cents: price });
    }
  }

  // Rate cards loaded from storage may not have been through parseRateCard.
  const tierCents = rateCard.tierCents[tier.key];
  if (tierCents === undefined) throw new RangeError(`Rate card has no price for ${tier.key} homes`);
  if (!Number.isSafeInteger(tierCents) || tierCents < 1 || tierCents > MAX_PRICE_CENTS) throw new RangeError("Rate card tier price is invalid");
  const providerCents = tierCents + adjustmentCents;
  if (!Number.isSafeInteger(providerCents) || providerCents > MAX_PRICE_CENTS) throw new RangeError("Price is too large");
  return { serviceKey: template.serviceKey, tierKey: tier.key, tierCents, adjustmentCents, adjustments, providerCents, priceUnit: template.priceUnit };
}
