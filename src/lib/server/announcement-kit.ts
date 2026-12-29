import "server-only";

import { createHash, randomUUID } from "node:crypto";
import QRCode from "qrcode";

import { announcementKitText, buildAnnouncementKit, type AnnouncementKitContent, type AnnouncementKitResult, type AnnouncementReview } from "@/lib/announcement-kit";
import { requireAmenityManager } from "@/lib/server/amenity-auth";
import type { SessionUser } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { HoaWorkflowError } from "@/lib/server/hoa";
import { canonicalCommunityUrl, publicSharingEnabled, PUBLIC_REQUEST_STATUSES } from "@/lib/server/public-request-sharing";
import { normalizeServiceCategory } from "@/lib/service-categories";
import { getServiceTemplate } from "@/lib/service-templates/catalog";

/**
 * The resident announcement kit for one community and service (#124).
 *
 * Reading never writes: it links to the community's existing public page and never
 * creates a share token or publishes anything. Until a manager has shared a
 * service request (which creates that page) or while public sharing is off,
 * the kit is "not ready" and carries no link or QR code.
 *
 * Access is the same rule as amenity management: active `hoa_manager` /
 * `hoa_team` staff of this exact HOA, or a Bundleen admin with an access level.
 */
export async function getAnnouncementKit(user: SessionUser, communityId: string, serviceKey: string): Promise<AnnouncementKitResult> {
  await requireAmenityManager(user, communityId);
  const template = getServiceTemplate(serviceKey);
  if (!template) throw new HoaWorkflowError("That service is not available.", 404);

  const community = await db.community.findUnique({
    where: { id: communityId },
    select: { name: true, hoaProfile: { select: { displayName: true } }, publicShare: { select: { token: true } } },
  });
  if (!community) throw new HoaWorkflowError("You do not have access to this community.", 403);

  const communityName = community.hoaProfile?.displayName?.trim() || community.name;
  const base = { communityName, serviceKey: template.serviceKey, serviceName: template.displayName };
  if (!publicSharingEnabled()) return { status: "not_ready", reason: "sharing_off", ...base };
  if (!community.publicShare) return { status: "not_ready", reason: "no_share", ...base };

  // Match the requests actually listed on the public community page. A token
  // survives disabling shares, and a different service cannot make this kit ready.
  const requests = await db.hoaServiceRequest.findMany({
    where: { communityId, kind: "optional_group", status: { in: [...PUBLIC_REQUEST_STATUSES] }, publicShare: { enabled: true } },
    select: { category: true },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  if (!requests.some((request) => normalizeServiceCategory(request.category) === template.category)) {
    return { status: "not_ready", reason: "no_service_share", ...base };
  }

  // One place decides where residents land, so the address sign-up page (#117)
  // can replace the community page without touching the kit's wording.
  const signUpUrl = canonicalCommunityUrl(community.publicShare.token);
  const kit = buildAnnouncementKit({ communityName, serviceKey: template.serviceKey, signUpUrl });
  const qrSvg = await QRCode.toString(signUpUrl, { type: "svg", margin: 2, errorCorrectionLevel: "M" });
  const review = await reviewState(user, communityId, template.serviceKey, kit);
  return { status: "ready", review, ...base, communityName: kit.communityName, signUpUrl, qrSvg, kit };
}

const textHash = (kit: AnnouncementKitContent) => createHash("sha256").update(JSON.stringify(announcementKitText(kit))).digest("hex");
const record = (row: { approvedByName: string; approvedAt: Date } | null) => row && { approvedByName: row.approvedByName, approvedAt: row.approvedAt.toISOString() };

async function reviewState(user: SessionUser, communityId: string, serviceKey: string, kit: AnnouncementKitContent): Promise<AnnouncementReview> {
  const hash = textHash(kit);
  const approval = record(await db.communityAnnouncementApproval.findUnique({ where: { communityId_serviceKey_textHash: { communityId, serviceKey, textHash: hash } } }));
  const earlierApproval = approval ? null : record(await db.communityAnnouncementApproval.findFirst({ where: { communityId, serviceKey }, orderBy: { approvedAt: "desc" } }));
  return { textHash: hash, canApprove: Boolean(await managerAssignment(user.id, communityId)), approval, earlierApproval };
}

/** Only the HOA's own manager approves, not a team member or a Bundleen admin. */
function managerAssignment(userId: string, communityId: string) {
  return db.communityStaffAssignment.findFirst({ where: { userId, communityId, role: "hoa_manager", status: "active" }, select: { id: true } });
}

/** Records who approved the announcement, when, and its exact text (owner decision). Sends nothing. */
export async function approveAnnouncementKit(user: SessionUser, input: { communityId: string; serviceKey: string; textHash: string }) {
  const { communityId, serviceKey } = input;
  const result = await getAnnouncementKit(user, communityId, serviceKey);
  if (result.status !== "ready") throw new HoaWorkflowError("This announcement is not ready yet.", 409);
  const review = result.review!;
  if (!review.canApprove) throw new HoaWorkflowError("Only a manager of this HOA can approve the announcement.", 403);
  if (review.textHash !== input.textHash) throw new HoaWorkflowError("The announcement changed. Review the new text and approve it again.", 409);
  if (review.approval) return review.approval;
  // A second approval of the same text at the same moment keeps the first.
  await db.communityAnnouncementApproval.createMany({
    data: [{ id: randomUUID(), communityId, serviceKey, textHash: review.textHash, text: announcementKitText(result.kit), approvedByUserId: user.id, approvedByName: (user.name?.trim() || user.email).slice(0, 200) }],
    skipDuplicates: true,
  });
  return record(await db.communityAnnouncementApproval.findUniqueOrThrow({ where: { communityId_serviceKey_textHash: { communityId, serviceKey, textHash: review.textHash } } }))!;
}
