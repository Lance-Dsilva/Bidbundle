/**
 * A template as people see it (#122): name, scope, frequency and the options a
 * provider prices. Safe for the browser; built from the request's frozen
 * snapshot on the server, never from the live catalog.
 */
import { FREQUENCY_QUESTION, NEIGHBOR_TIERS, pricedQuestions, serviceTemplateSchema, type NeighborTierKey, type ServiceTemplate } from "@/lib/service-templates/schema";

const CADENCE_LABELS: Record<Exclude<ServiceTemplate["frequency"]["cadence"], "resident_choice">, string> = {
  weekly: "Weekly",
  every_2_weeks: "Every 2 weeks",
  monthly: "Monthly",
  every_2_months: "Every 2 months",
  quarterly: "Every 3 months",
};

function listOf(items: string[]) {
  return items.length <= 2 ? items.join(" or ") : `${items.slice(0, -1).join(", ")} or ${items[items.length - 1]}`;
}
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function cadenceLabel(template: ServiceTemplate) {
  const season = template.frequency.season;
  const cadence = template.frequency.cadence;
  const how = cadence === "resident_choice"
    ? `Each home chooses: ${listOf((template.priceQuestions.find((q) => q.key === FREQUENCY_QUESTION)?.answers ?? []).map((a) => a.label.charAt(0).toLowerCase() + a.label.slice(1)))}`
    : CADENCE_LABELS[cadence];
  return `${how}, ${season === "year_round" ? "year-round" : `${MONTHS[season.startMonth - 1]} to ${MONTHS[season.endMonth - 1]}`}`;
}

export type ServiceTemplateDisplay = {
  serviceKey: string;
  displayName: string;
  scope: string[];
  notIncluded: string[];
  cadenceLabel: string;
  priceUnit: ServiceTemplate["priceUnit"];
  /** Every non-baseline answer a provider prices, in template order. */
  options: Array<{ questionKey: string; answerKey: string; label: string }>;
  /** Baseline answers the group prices are for, e.g. "Pool size: Standard". */
  basePriceFor: string[];
};

export function templateDisplay(template: ServiceTemplate): ServiceTemplateDisplay {
  return {
    serviceKey: template.serviceKey,
    displayName: template.displayName,
    scope: [...template.scope],
    notIncluded: [...template.notIncluded],
    cadenceLabel: cadenceLabel(template),
    priceUnit: template.priceUnit,
    options: pricedQuestions(template).flatMap((question) => question.answers
      .filter((answer) => !answer.baseline)
      .map((answer) => ({ questionKey: question.key, answerKey: answer.key, label: `${question.label}: ${answer.label}` }))),
    // What the group prices cover, so providers price the base home and add extras on top.
    basePriceFor: pricedQuestions(template).map((question) => `${question.label}: ${question.answers.find((answer) => answer.baseline)!.label}`),
  };
}

/** For serializers: a stored snapshot that does not parse shows nothing rather than guessing. */
export function snapshotDisplay(snapshot: unknown): ServiceTemplateDisplay | null {
  const parsed = serviceTemplateSchema.safeParse(snapshot);
  return parsed.success ? templateDisplay(parsed.data) : null;
}

/** "per month" / "per visit": next to an amount that is already per home. */
export const PRICE_UNIT_SHORT_LABELS: Record<ServiceTemplate["priceUnit"], string> = {
  per_home_per_month: "per month",
  per_home_per_visit: "per visit",
};

export const PRICE_UNIT_LABELS: Record<ServiceTemplate["priceUnit"], string> = {
  per_home_per_month: "per home per month",
  per_home_per_visit: "per home per visit",
};

/** "3–5 homes", "20+ homes": built from NEIGHBOR_TIERS so every screen agrees. */
export function neighborTierLabel(tier: { minHomes: number; maxHomes: number | null }) {
  return tier.maxHomes === null ? `${tier.minHomes}+ homes` : `${tier.minHomes}–${tier.maxHomes} homes`;
}
export const NEIGHBOR_TIER_LABELS = Object.fromEntries(NEIGHBOR_TIERS.map((tier) => [tier.key, neighborTierLabel(tier)])) as Record<NeighborTierKey, string>;
export const NEIGHBOR_TIER_SUMMARY = NEIGHBOR_TIERS.map((tier) => neighborTierLabel(tier).replace(" homes", "")).join(", ") + " homes";

/** Shown wherever a provider's price appears before a resident's total exists. */
export const RESIDENT_FEE_NOTE = "Provider’s price. Bundleen’s fee is added to each resident’s share and shown before anyone joins.";

/** Request statuses after a provider is picked, when residents can join (#122). */
export const SERVICE_ENROLLMENT_STATUSES: readonly string[] = ["awarded", "scheduled", "in_progress"];
