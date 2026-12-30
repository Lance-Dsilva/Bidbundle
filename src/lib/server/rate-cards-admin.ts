import "server-only";

import { db } from "@/lib/server/db";
import { rateCardSummary, templateHash, type RateCardSummary } from "@/lib/server/service-template-requests";
import { serviceTemplateSchema, type RateCard } from "@/lib/service-templates/schema";

/** Newest first from the database, then grouped for reading. */
export const RATE_CARD_LIMIT = 300;

export type AdminRateCardRow = {
  id: string;
  service: string;
  area: string;
  community: string;
  provider: string;
  status: "chosen" | "waiting" | "expired" | "not_chosen";
  submittedAt: string;
  prices: RateCardSummary;
};

/** Every provider's current rate card for a standard service, by service, then area, then price (#119). */
export async function listRateCards(now = new Date()): Promise<{ rows: AdminRateCardRow[]; truncated: boolean }> {
  const bids = await db.serviceBid.findMany({
    where: { pricingBasis: "rate_card", status: { in: ["submitted", "accepted", "rejected", "expired"] }, rateCards: { some: {} } },
    orderBy: [{ submittedAt: "desc" }, { id: "asc" }],
    take: RATE_CARD_LIMIT + 1,
    select: {
      id: true, status: true, submittedAt: true, validUntil: true,
      provider: { select: { fullName: true, providerProfile: { select: { companyName: true } } } },
      rateCards: { orderBy: { bidVersion: "desc" }, take: 1, select: { rateCard: true } },
      request: { select: {
        serviceTemplateSnapshot: true, serviceTemplateHash: true,
        community: { select: { name: true, hoaProfile: { select: { locality: true, region: true, postalCode: true } } } },
      } },
    },
  });
  const rows = bids.slice(0, RATE_CARD_LIMIT).flatMap((bid): AdminRateCardRow[] => {
    // Read directly, not through requestTemplate: admins still see cards while standard services are paused.
    // A stored service that no longer matches its hash shows no prices rather than wrong ones.
    const parsed = serviceTemplateSchema.safeParse(bid.request.serviceTemplateSnapshot);
    if (!parsed.success || templateHash(parsed.data) !== bid.request.serviceTemplateHash) return [];
    const template = parsed.data;
    const place = bid.request.community.hoaProfile;
    return [{
      id: bid.id,
      service: template.displayName,
      area: place ? `${place.locality}, ${place.region} ${place.postalCode}` : "No address on file",
      community: bid.request.community.name,
      provider: bid.provider.providerProfile?.companyName?.trim() || bid.provider.fullName,
      status: bid.status === "accepted" ? "chosen" : bid.status === "rejected" ? "not_chosen"
        : bid.status === "expired" || (bid.validUntil && bid.validUntil <= now) ? "expired" : "waiting",
      submittedAt: bid.submittedAt.toISOString(),
      prices: rateCardSummary(template, bid.rateCards[0].rateCard as RateCard),
    }];
  });
  rows.sort((a, b) => a.service.localeCompare(b.service) || a.area.localeCompare(b.area) || a.community.localeCompare(b.community) || a.prices.tiers[0].cents - b.prices.tiers[0].cents);
  return { rows, truncated: bids.length > RATE_CARD_LIMIT };
}
