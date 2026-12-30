import "server-only";

import { db } from "@/lib/server/db";
import { providerVerificationSelect } from "@/lib/provider-verification";
import { coverageLapse, type CoverageLapse } from "@/lib/server/provider-coverage-lapse";
import { salesTaxRule } from "@/lib/sales-tax";
import { missingPapers } from "@/lib/server/signed-papers";
import { rateCardSummary, templateHash, type RateCardSummary } from "@/lib/server/service-template-requests";
import { serviceTemplateSchema, type RateCard } from "@/lib/service-templates/schema";
import type { PaperKind } from "@/lib/signed-papers";

export type ServiceOffer = { bidId: string; version: number; provider: string; prices: RateCardSummary; validUntil: string | null; problem: CoverageLapse | "expired" | null; providerUserId: string; missingPapers: PaperKind[] };
export type ServiceOfferRequest = { requestId: string; service: string; community: string; communityId: string; taxKnown: boolean; offers: ServiceOffer[] };

/** Standard services in an HOA that wait for Bundleen to present a provider (#146). Awarding repeats every check. */
export async function listServiceOffers(now = new Date()): Promise<ServiceOfferRequest[]> {
  const requests = await db.hoaServiceRequest.findMany({
    where: { serviceTemplateKey: { not: null }, status: { in: ["open_for_bids", "bidding_closed"] }, agreement: { is: null }, community: { type: "hoa", status: "active" } },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: {
      id: true, serviceTemplateSnapshot: true, serviceTemplateHash: true,
      communityId: true,
      community: { select: { name: true, hoaProfile: { select: { minimumInsuranceCoverageCents: true, requiresAdditionalInsured: true, region: true } } } },
      bids: {
        where: { status: "submitted", pricingBasis: "rate_card" },
        select: { id: true, version: true, validUntil: true, providerUserId: true, rateCards: { orderBy: { bidVersion: "desc" }, take: 1, select: { rateCard: true } },
          provider: { select: { fullName: true, providerProfile: { select: { companyName: true, accountStatus: true, ...providerVerificationSelect } } } } },
      },
    },
  });
  const pairs = requests.flatMap((request) => request.bids.map((bid) => ({ providerUserId: bid.providerUserId, communityId: request.communityId })));
  const missing = await missingPapers(db, pairs, now);
  const missingFor = (providerUserId: string, communityId: string) => missing[pairs.findIndex((pair) => pair.providerUserId === providerUserId && pair.communityId === communityId)];
  return requests.flatMap((request) => {
    const parsed = serviceTemplateSchema.safeParse(request.serviceTemplateSnapshot);
    if (!parsed.success || templateHash(parsed.data) !== request.serviceTemplateHash) return [];
    const offers = request.bids.flatMap((bid): ServiceOffer[] => bid.rateCards[0] ? [{
      bidId: bid.id, version: bid.version, providerUserId: bid.providerUserId, missingPapers: missingFor(bid.providerUserId, request.communityId),
      provider: bid.provider.providerProfile?.companyName?.trim() || bid.provider.fullName,
      prices: rateCardSummary(parsed.data, bid.rateCards[0].rateCard as RateCard),
      validUntil: bid.validUntil?.toISOString() ?? null,
      problem: coverageLapse(bid.provider.providerProfile, request.community.hoaProfile, now) ?? (bid.validUntil && bid.validUntil <= now ? "expired" : null),
    }] : []);
    offers.sort((a, b) => a.prices.tiers[0].cents - b.prices.tiers[0].cents);
    return [{ requestId: request.id, service: parsed.data.displayName, community: request.community.name, communityId: request.communityId, taxKnown: salesTaxRule(request.community.hoaProfile?.region, parsed.data.serviceKey) !== null, offers }];
  });
}
