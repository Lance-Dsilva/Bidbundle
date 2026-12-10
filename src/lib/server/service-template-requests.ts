import "server-only";
/**
 * Service-template requests (#122): the request, bid and award terms for a
 * recurring service described by a shared template (#121). No database access
 * here; hoa-market.ts persists what these functions return, and the database
 * re-checks it (migration 20261208000100_service_template_requests).
 *
 * Prices are the provider's, in integer cents. Bundleen's fee is added on top
 * when residents join and are billed (#137), never inside a rate card.
 */
import { createHash } from "node:crypto";
import { HoaWorkflowError } from "@/lib/server/hoa";
import { cadenceLabel, neighborTierLabel, templateDisplay } from "@/lib/service-templates/display";
import { SERVICE_TEMPLATES, getServiceTemplate } from "@/lib/service-templates/catalog";
import { NEIGHBOR_TIERS, parseRateCard, serviceTemplateSchema, type RateCard, type ServiceTemplate, pricedQuestions } from "@/lib/service-templates/schema";
import { normalizeServiceCategory, type ServiceCategory } from "@/lib/service-categories";

export { cadenceLabel };

/** Off by default until resident joining (#122 part 2) and billing (part 3) land. */
export function serviceTemplateRequestsEnabled(env: Record<string, string | undefined> = process.env) {
  return env.SERVICE_TEMPLATE_REQUESTS === "1";
}

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonical((value as Record<string, unknown>)[key])]));
  }
  return value;
}

/** sha256 of the template with sorted keys, so the same content always hashes the same. */
export function templateHash(template: ServiceTemplate) {
  return createHash("sha256").update(JSON.stringify(canonical(template))).digest("hex");
}

/** Fields stored on a new request. The template comes from the catalog, never the browser. */
export function templateRequestFields(serviceKey: string, input: { category: string; kind: string; poolTemplate?: unknown }) {
  if (!serviceTemplateRequestsEnabled()) throw new HoaWorkflowError("Service templates are not available yet.", 404);
  const template = getServiceTemplate(serviceKey);
  if (!template) throw new HoaWorkflowError("Choose one of the available services.", 400);
  if (input.kind !== "optional_group" || input.category !== template.category || input.poolTemplate != null) {
    throw new HoaWorkflowError("This service is an optional service residents join, in its own category.", 400);
  }
  return {
    serviceTemplateKey: template.serviceKey,
    serviceTemplateSnapshot: template,
    serviceTemplateHash: templateHash(template),
  };
}

/** The template a request was created with. A stored snapshot that no longer parses needs review. */
export function requestTemplate(request: { serviceTemplateKey: string | null; serviceTemplateSnapshot: unknown; serviceTemplateHash: string | null }) {
  if (!request.serviceTemplateKey) return null;
  // Turning the flag off pauses every template request at publish, bid and award.
  if (!serviceTemplateRequestsEnabled()) throw new HoaWorkflowError("Service templates are paused.", 409);
  const parsed = serviceTemplateSchema.safeParse(request.serviceTemplateSnapshot);
  if (!parsed.success || parsed.data.serviceKey !== request.serviceTemplateKey || templateHash(parsed.data) !== request.serviceTemplateHash) {
    throw new HoaWorkflowError("This request's service details need review before it can continue.", 409);
  }
  return parsed.data;
}

/**
 * Bid terms for a rate card. The bid row keeps the existing columns: its price
 * is the 3–5 home tier (the most a home pays before answer adjustments), per
 * home per price unit, never a whole-job total. Scope and exclusions are the
 * template's, so every provider quotes the same work.
 */
export function rateCardBidTerms(template: ServiceTemplate, input: unknown): {
  rateCard: RateCard; amountCents: number; perHomeCents: number; scope: string; exclusions: string; cadenceLabel: string;
} {
  let rateCard: RateCard;
  try {
    rateCard = parseRateCard(template, input);
  } catch {
    throw new HoaWorkflowError("Enter one price for each group size (never rising as more homes join) and a price for each option.", 400);
  }
  const firstTier = rateCard.tierCents["3_5"];
  return {
    rateCard,
    amountCents: firstTier,
    perHomeCents: firstTier,
    scope: template.scope.join("; "),
    exclusions: template.notIncluded.join("; "),
    cadenceLabel: cadenceLabel(template),
  };
}

export type RateCardSummary = {
  priceUnit: ServiceTemplate["priceUnit"];
  tiers: Array<{ label: string; cents: number }>;
  options: Array<{ label: string; cents: number }>;
};

/** Labelled prices for display, from the request's frozen template. Never recomputed in the browser. */
export function rateCardSummary(template: ServiceTemplate, rateCard: RateCard): RateCardSummary {
  return {
    priceUnit: template.priceUnit,
    tiers: NEIGHBOR_TIERS.map((tier) => ({
      label: neighborTierLabel(tier),
      cents: rateCard.tierCents[tier.key],
    })),
    options: pricedQuestions(template).flatMap((question) => question.answers
      .filter((answer) => !answer.baseline)
      .map((answer) => ({ label: `${question.label}: ${answer.label}`, cents: rateCard.adjustmentCents[question.key]?.[answer.key] ?? 0 }))),
  };
}

/**
 * Provider trades that see and may bid on a request: its own category plus any
 * other trades its standard service names (#128: the gardener reaches lawn care
 * and landscaping providers). Read from the request's frozen template when there
 * is one, so a later catalog change never locks out a provider who already bid;
 * the catalog is used only before the snapshot exists (when the request opens).
 */
export function requestTradeCategories(request: { category: string; serviceTemplateKey?: string | null; serviceTemplateSnapshot?: unknown }): ServiceCategory[] {
  const own = normalizeServiceCategory(request.category);
  const frozen = request.serviceTemplateSnapshot && typeof request.serviceTemplateSnapshot === "object"
    ? (request.serviceTemplateSnapshot as { alsoMatches?: unknown }).alsoMatches
    : undefined;
  const named = Array.isArray(frozen) ? frozen : request.serviceTemplateKey ? getServiceTemplate(request.serviceTemplateKey)?.alsoMatches ?? [] : [];
  const extra = named.flatMap((value) => {
    const category = typeof value === "string" ? normalizeServiceCategory(value) : null;
    return category ? [category] : [];
  });
  return [...new Set([...(own ? [own] : []), ...extra])];
}

/** Standard services a manager may open, or none while the flag is off. */
export function managerServiceTemplates(env: Record<string, string | undefined> = process.env) {
  return serviceTemplateRequestsEnabled(env) ? SERVICE_TEMPLATES.map((template) => ({ ...templateDisplay(template), category: template.category })) : [];
}
