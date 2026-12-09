/**
 * Shared template format for recurring services (#121).
 *
 * Every recurring service (pool care, lawn mowing, pest control, ...) is
 * described by one template stored as data in src/content/service-templates.json.
 * Providers price a template with a rate card: one price per neighbor tier plus
 * a fixed price for each non-baseline answer to the template's price questions.
 *
 * Amounts here are the provider's price in integer cents. Bundleen's fee is
 * added on top by the fee-on-top helpers (#137), never inside a rate card.
 */
import { z } from "zod";
import { SERVICE_CATEGORIES } from "@/lib/service-categories";

/** The same four bands for every service; the smallest group is 3 homes. */
export const NEIGHBOR_TIERS = [
  { key: "3_5", minHomes: 3, maxHomes: 5 },
  { key: "6_9", minHomes: 6, maxHomes: 9 },
  { key: "10_19", minHomes: 10, maxHomes: 19 },
  { key: "20_plus", minHomes: 20, maxHomes: null },
] as const;
export type NeighborTierKey = (typeof NEIGHBOR_TIERS)[number]["key"];
export const MIN_GROUP_HOMES = NEIGHBOR_TIERS[0].minHomes;

/** Same ceiling the price ladder uses: $500,000 for any one price. */
export const MAX_PRICE_CENTS = 50_000_000;

const key = z.string().regex(/^[a-z][a-z0-9_]{1,39}$/);
const text = z.string().trim().min(1).max(200);
const textList = z.array(text).min(1).max(20);

const answerSchema = z.strictObject({
  key,
  label: text,
  /** The answer that adds nothing to the price (for example a standard-size pool). */
  baseline: z.literal(true).optional(),
});

const priceQuestionSchema = z.strictObject({
  key,
  label: text,
  /** home_detail answers are saved to the home and reused across services (#118). */
  kind: z.enum(["home_detail", "service_detail"]),
  answers: z.array(answerSchema).min(2).max(6),
}).superRefine((question, ctx) => {
  const keys = question.answers.map((answer) => answer.key);
  if (new Set(keys).size !== keys.length) ctx.addIssue({ code: "custom", message: "Answer keys must be unique" });
  if (question.answers.filter((answer) => answer.baseline).length !== 1) {
    ctx.addIssue({ code: "custom", message: "Each question needs exactly one baseline answer" });
  }
});

/**
 * Home details are saved to the home and reused across services (#118), so
 * every template that asks one must ask it the same way: same key, label and
 * answers. Add a detail here before a template uses it.
 */
export const HOME_DETAILS = {
  pool_size: { label: "Pool size", answers: [["standard", "Standard"], ["large", "Large"]] },
  spa: { label: "Attached spa", answers: [["no", "No"], ["yes", "Yes"]] },
  lot_size: { label: "Lot size", answers: [["under_8000_sqft", "Under 8,000 sq ft"], ["over_8000_sqft", "Over 8,000 sq ft"]] },
  stories: { label: "Stories", answers: [["one", "One story"], ["two", "Two stories"]] },
  // Yard details (#128): things a resident can count or point to, as providers quote them.
  lawn_size: { label: "Lawn size", answers: [["none", "No lawn"], ["small", "Small (up to 1,500 sq ft)"], ["medium", "Medium (1,500 to 4,000 sq ft)"], ["large", "Large (over 4,000 sq ft)"]] },
  shrubs: { label: "Bushes and hedges to trim", answers: [["none", "None"], ["up_to_5", "1 to 5"], ["from_6_to_10", "6 to 10"], ["from_11_to_20", "11 to 20"], ["over_20", "21 or more"]] },
  weed_beds: { label: "Beds to weed", answers: [["none", "None"], ["front", "Front beds"], ["back", "Back beds"], ["front_and_back", "Front and back beds"]] },
} as const satisfies Record<string, { label: string; answers: readonly (readonly [string, string])[] }>;

const month = z.number().int().min(1).max(12);

/** Fixed cadences, least frequent last. */
export const CADENCES = ["weekly", "every_2_weeks", "monthly", "every_2_months", "quarterly"] as const;
/**
 * "resident_choice": each resident picks how often (#128). The template then asks
 * a service_detail question keyed FREQUENCY_QUESTION whose answers are cadences,
 * with the least frequent as the baseline, since more visits only add to the price.
 */
export const FREQUENCY_QUESTION = "frequency";

export const serviceTemplateSchema = z.strictObject({
  version: z.literal(1),
  serviceKey: key,
  displayName: text,
  /** Provider matching still uses SERVICE_CATEGORIES; several templates may share one. */
  category: z.enum(SERVICE_CATEGORIES),
  scope: textList,
  notIncluded: textList,
  frequency: z.strictObject({
    cadence: z.enum([...CADENCES, "resident_choice"]),
    /** A season may wrap the new year (startMonth 11, endMonth 2 = Nov through Feb). */
    season: z.union([
      z.literal("year_round"),
      z.strictObject({ startMonth: month, endMonth: month }).refine((s) => s.startMonth !== s.endMonth, "Use year_round or a range of at least two months"),
    ]),
  }),
  priceUnit: z.enum(["per_home_per_month", "per_home_per_visit"]),
  priceQuestions: z.array(priceQuestionSchema).min(1).max(4),
  proofPerVisit: textList,
  validComplaints: textList,
  providerRequirements: textList,
}).superRefine((template, ctx) => {
  const keys = template.priceQuestions.map((question) => question.key);
  if (new Set(keys).size !== keys.length) ctx.addIssue({ code: "custom", message: "Question keys must be unique" });
  const frequency = template.priceQuestions.find((question) => question.key === FREQUENCY_QUESTION);
  if (template.frequency.cadence === "resident_choice") {
    const cadences: readonly string[] = CADENCES;
    const offered = frequency?.answers.map((answer) => answer.key) ?? [];
    const leastFrequent = [...offered].sort((a, b) => cadences.indexOf(b) - cadences.indexOf(a))[0];
    if (!frequency || frequency.kind !== "service_detail" || offered.some((key) => !cadences.includes(key))
        || frequency.answers.find((answer) => answer.baseline)?.key !== leastFrequent) {
      ctx.addIssue({ code: "custom", message: `A resident-chosen frequency needs a service_detail "${FREQUENCY_QUESTION}" question of cadences, with the least frequent as the baseline` });
    }
  } else if (frequency) {
    ctx.addIssue({ code: "custom", message: `Only a resident-chosen frequency may ask "${FREQUENCY_QUESTION}"` });
  }
  for (const question of template.priceQuestions) {
    if (question.kind !== "home_detail") continue;
    const shared = HOME_DETAILS[question.key as keyof typeof HOME_DETAILS];
    // Same answers, labels and order everywhere, so a saved home detail reads the same in every service.
    const answers = question.answers.map((answer) => [answer.key, answer.label]);
    if (!Object.hasOwn(HOME_DETAILS, question.key) || shared.label !== question.label || JSON.stringify(answers) !== JSON.stringify(shared.answers)) {
      ctx.addIssue({ code: "custom", message: `Home detail "${question.key}" must match the shared HOME_DETAILS entry` });
    }
  }
});

export type ServiceTemplate = z.infer<typeof serviceTemplateSchema>;

const cents = z.number().int().min(0).max(MAX_PRICE_CENTS);

export type RateCard = {
  serviceKey: string;
  tierCents: Record<NeighborTierKey, number>;
  /** Fixed price per non-baseline answer; baseline answers are always 0. */
  adjustmentCents: Record<string, Record<string, number>>;
};

/**
 * Validates a provider's rate card against its template: every tier priced,
 * prices never rise as more homes join, and exactly one non-negative price for
 * each non-baseline answer. Throws a ZodError on anything else.
 */
export function parseRateCard(template: ServiceTemplate, input: unknown): RateCard {
  const tierShape = Object.fromEntries(NEIGHBOR_TIERS.map((tier) => [tier.key, cents.min(1)])) as Record<NeighborTierKey, typeof cents>;
  const adjustmentShape = Object.fromEntries(template.priceQuestions.map((question) => [
    question.key,
    z.strictObject(Object.fromEntries(question.answers.filter((answer) => !answer.baseline).map((answer) => [answer.key, cents]))),
  ]));
  return z.strictObject({
    serviceKey: z.literal(template.serviceKey),
    tierCents: z.strictObject(tierShape),
    adjustmentCents: z.strictObject(adjustmentShape),
  }).superRefine((card, ctx) => {
    const prices = NEIGHBOR_TIERS.map((tier) => card.tierCents[tier.key]);
    if (prices.some((price, index) => index > 0 && price > prices[index - 1])) {
      ctx.addIssue({ code: "custom", message: "Tier prices cannot rise as more homes join" });
    }
  }).parse(input) as RateCard;
}
