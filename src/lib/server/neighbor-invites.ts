import "server-only";
/**
 * A joined resident invites neighbors (#120). The link opens the service's
 * public page, so it exists only while the HOA manager shares that page.
 */
import { db } from "@/lib/server/db";
import { HoaWorkflowError } from "@/lib/server/hoa";
import { neighborInviteMessage, type InvitePrice, type NeighborInvite } from "@/lib/neighbor-invite";
import { canonicalShareUrl, getPublicRequest, publicSharingEnabled } from "@/lib/server/public-request-sharing";
import { neighborLink } from "@/lib/server/referral-credits";
import { getServiceEnrollment } from "@/lib/server/service-template-enrollment";
import { PRICE_UNIT_SHORT_LABELS } from "@/lib/service-templates/display";

/** Null unless the resident joined this service, it still takes homes, and its public page is shared. */
async function inviteContext(userId: string, requestId: string) {
  if (!publicSharingEnabled()) return null;
  const request = await db.hoaServiceRequest.findUnique({
    where: { id: requestId },
    select: { communityId: true, serviceTemplateKey: true, publicShare: true, agreement: { select: { id: true } }, community: { select: { publicShare: true } } },
  });
  if (!request?.publicShare?.enabled || !request.community.publicShare) return null;
  const home = await db.communityMembership.findFirst({ where: { userId, communityId: request.communityId, status: "active", unitId: { not: null }, unit: { occupancyStatus: "occupied" }, user: { isVerified: true, role: "homeowner" } }, select: { unitId: true } });
  if (!home?.unitId) return null;
  const joined = request.serviceTemplateKey
    ? await db.serviceTemplateEnrollment.findFirst({ where: { requestId, unitId: home.unitId, payerUserId: userId, status: "active" }, select: { id: true } })
    : await db.hoaRequestParticipation.findFirst({ where: { requestId, unitId: home.unitId, userId, response: "joined" }, select: { id: true } });
  if (!joined) return null;
  // A provider that is ending the service takes no new homes.
  if (request.agreement && await db.recurringPlan.findFirst({ where: { agreementId: request.agreement.id, status: { not: "active" } }, select: { id: true } })) return null;
  const summary = await getPublicRequest(request.community.publicShare.token, request.publicShare.token);
  if (!summary || !["open", "join_in_account"].includes(summary.enrollmentAvailability)) return null;
  return { request, unitId: home.unitId, summary };
}

const joinedFrom = (userId: string, requestId: string) => db.neighborReferralLink.findUnique({ where: { requestId_referrerUserId: { requestId, referrerUserId: userId } }, select: { code: true } })
  .then((link) => link ? db.neighborInviteJoin.count({ where: { linkCode: link.code } }) : 0);

/** Whether to offer the invite, and how many homes joined from this resident's link. */
export async function getInviteStatus(userId: string, requestId: string): Promise<{ available: boolean; joinedFromLink: number }> {
  const [context, joinedFromLink] = await Promise.all([inviteContext(userId, requestId), joinedFrom(userId, requestId)]);
  return { available: context !== null, joinedFromLink };
}

/** The next lower price, as the inviter would pay it. Null when no larger group costs less. */
async function nextPrice(userId: string, requestId: string, context: NonNullable<Awaited<ReturnType<typeof inviteContext>>>): Promise<InvitePrice | null> {
  if (context.request.serviceTemplateKey) {
    const { quote, tiers } = await getServiceEnrollment(userId, requestId);
    const next = tiers.find((tier) => tier.minHomes > quote.homeCount && tier.totalCents < quote.totalCents);
    return next ? { homesNeeded: next.minHomes - quote.homeCount, fromCents: quote.totalCents, toCents: next.totalCents, unit: PRICE_UNIT_SHORT_LABELS[quote.priceUnit], myHomeOnly: true } : null;
  }
  const { summary } = context;
  // Without the fee it is not what a resident pays, so the message names no price.
  if (!summary.priceLadder || !summary.priceIncludesFee) return null;
  const { tiers, guaranteedPerHomeCents: now } = summary.priceLadder;
  const next = tiers.find((tier) => tier.minHomes > summary.joinedHomes && tier.perHomeCents < now);
  return next ? { homesNeeded: next.minHomes - summary.joinedHomes, fromCents: now, toCents: next.perHomeCents, unit: "per home for the full service term", myHomeOnly: false } : null;
}

export async function createNeighborInvite(userId: string, requestId: string): Promise<NeighborInvite> {
  const context = await inviteContext(userId, requestId);
  if (!context) throw new HoaWorkflowError("Invites are not available for this service right now.", 409);
  const link = await db.$transaction((tx) => neighborLink(tx, { userId, unitId: context.unitId, requestId, communityId: context.request.communityId }));
  const url = `${canonicalShareUrl(context.summary.path)}?ref=${link.code}`;
  const service = context.summary.standardPrice?.name ?? context.summary.service;
  return { url, service, message: neighborInviteMessage({ service, price: await nextPrice(userId, requestId, context), url }) };
}
