import "server-only";

import catalog from "@/content/marketing/service-catalog.json";
import type { HoaRequestStatus } from "@/generated/prisma/client";
import { addressMatchKey, unitFromLabel } from "@/lib/address-match";
import type { InstantPriceLookup, InstantPriceResult, InstantPriceService, PricedService } from "@/lib/instant-prices";
import type { FeeConfig } from "@/lib/resident-price";
import { db } from "@/lib/server/db";
import { readFeeConfig } from "@/lib/server/fee-config";
import { HoaWorkflowError } from "@/lib/server/hoa";
import { requestTemplate } from "@/lib/server/service-template-requests";
import { cadenceLabel, NEIGHBOR_TIER_LABELS, SERVICE_ENROLLMENT_STATUSES, templateDisplay } from "@/lib/service-templates/display";
import { baselineAnswers, residentQuote, residentTierQuotes } from "@/lib/service-templates/resident-quote";
import { MIN_GROUP_HOMES, NEIGHBOR_TIERS, type RateCard } from "@/lib/service-templates/schema";

/**
 * Instant prices by address (#117). Public: the caller is anonymous, so the
 * result names the community and its services, never a neighbor or a home.
 * Prices come only from rate cards frozen on an active agreement in that
 * community (#122), with Bundleen's fee on top (#137). Nothing is stored.
 */

type CatalogService = { key: string; name: string; status: string };
const SERVICES = catalog.services as CatalogService[];

/** Most homes share a ZIP code with few others; bounds the scan if not. */
const MAX_POSTAL_CODE_CANDIDATES = 5_000;

/**
 * The one active community whose address list holds this home. Overlapping
 * lists or a truncated scan match nothing rather than guess.
 */
async function matchCommunity(input: InstantPriceLookup) {
  const key = addressMatchKey(input.addressLine1, input.unit);
  if (!key) return null;
  const units = await db.communityUnit.findMany({
    where: { postalCode: { startsWith: input.postalCode.slice(0, 5) }, addressLine1: { not: null }, community: { status: "active" } },
    select: { communityId: true, addressLine1: true, label: true },
    take: MAX_POSTAL_CODE_CANDIDATES,
  });
  if (units.length >= MAX_POSTAL_CODE_CANDIDATES) return null;
  const communityIds = new Set(units
    .filter((unit) => addressMatchKey(unit.addressLine1, unitFromLabel(unit.label)) === key)
    .map((unit) => unit.communityId));
  if (communityIds.size !== 1) return null;
  const [communityId] = communityIds;
  return db.community.findFirst({ where: { id: communityId, status: "active" }, select: { id: true, name: true } });
}

export type PricedRequest = {
  serviceTemplateKey: string | null;
  serviceTemplateSnapshot: unknown;
  serviceTemplateHash: string | null;
  agreement: { id: string; rateCard: { rateCard: unknown } | null } | null;
};

/** Null when the request cannot be priced safely; the service then shows as coming soon. */
export function pricedService(request: PricedRequest, homesJoined: number, name: string, fees: FeeConfig): PricedService | null {
  let template;
  try {
    template = requestTemplate(request);
  } catch (error) {
    if (error instanceof HoaWorkflowError) return null;
    throw error;
  }
  const rateCard = request.agreement?.rateCard?.rateCard as RateCard | undefined;
  if (!template || !rateCard) return null;
  const answers = baselineAnswers(template);
  let quote, tiers;
  try {
    // A new home is priced as one more home in the group, as when it joins.
    quote = residentQuote(template, rateCard, homesJoined + 1, answers, fees);
    tiers = residentTierQuotes(template, rateCard, answers, fees);
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
  const groupSize = Math.max(homesJoined + 1, MIN_GROUP_HOMES);
  const next = NEIGHBOR_TIERS.find((tier) => tier.minHomes > groupSize);
  const nextQuote = next ? tiers.find((tier) => tier.minHomes === next.minHomes) : undefined;
  const lowers = nextQuote !== undefined && nextQuote.totalCents < quote.totalCents;
  return {
    status: "priced",
    serviceKey: template.serviceKey,
    name,
    priceUnit: template.priceUnit,
    cadenceLabel: cadenceLabel(template),
    basePriceFor: templateDisplay(template).basePriceFor,
    fromCents: quote.totalCents,
    tiers: tiers.map((tier) => ({ label: NEIGHBOR_TIER_LABELS[tier.tierKey], minHomes: tier.minHomes, maxHomes: tier.maxHomes, totalCents: tier.totalCents })),
    homesJoined,
    homesToNextTier: lowers ? next!.minHomes - homesJoined : null,
    nextTierCents: lowers ? nextQuote!.totalCents : null,
  };
}

export async function instantPricesForAddress(input: InstantPriceLookup): Promise<InstantPriceResult> {
  const community = await matchCommunity(input);
  if (!community) return { status: "outside" };
  const fees = readFeeConfig();

  const requests = await db.hoaServiceRequest.findMany({
    where: {
      communityId: community.id,
      serviceTemplateKey: { not: null },
      status: { in: SERVICE_ENROLLMENT_STATUSES as HoaRequestStatus[] },
      agreement: { status: "active", rateCard: { isNot: null } },
    },
    orderBy: { createdAt: "desc" },
    select: {
      serviceTemplateKey: true,
      serviceTemplateSnapshot: true,
      serviceTemplateHash: true,
      agreement: { select: { id: true, rateCard: { select: { rateCard: true } } } },
    },
    take: 100,
  });
  const agreementIds = requests.flatMap((request) => request.agreement ? [request.agreement.id] : []);
  const counts = agreementIds.length ? await db.serviceTemplateEnrollment.groupBy({
    by: ["agreementId"],
    where: { agreementId: { in: agreementIds }, status: "active" },
    _count: { _all: true },
  }) : [];
  const joined = new Map(counts.map((row) => [row.agreementId, row._count._all]));

  const services: InstantPriceService[] = SERVICES.map((service) => {
    // The newest awarded request for the service that prices cleanly.
    for (const request of requests.filter((candidate) => candidate.serviceTemplateKey === service.key)) {
      const priced = pricedService(request, joined.get(request.agreement!.id) ?? 0, service.name, fees);
      if (priced) return priced;
    }
    return { status: "coming_soon", serviceKey: service.key, name: service.name, takesInterest: service.status === "coming_soon" };
  });
  return { status: "matched", communityName: community.name, services };
}
