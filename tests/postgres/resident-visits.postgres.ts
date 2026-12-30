import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("@vercel/blob", () => ({ put: vi.fn(async () => ({})), del: vi.fn(), get: vi.fn() }));
vi.mock("@/lib/server/notifications", async (original) => ({ ...await original<object>(), scheduleOutboxDrain: vi.fn() }));

import { db } from "@/lib/server/db";
import { awardBid, createHoaRequest, createVisitReview, getResidentHoaHub, saveDayPlan, submitBid, updateVisitStatus } from "@/lib/server/hoa-market";
import { storeProviderCredential } from "@/lib/server/provider-credentials";
import { updateProviderAdministration } from "@/lib/server/providers-admin";
import { listVisitPhotos } from "@/lib/server/visit-photos";
import { bidSubmitSchema, hoaRequestCreateSchema } from "@/lib/validation/hoa";

afterAll(() => db.$disconnect());
const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000);

async function user(role: "homeowner" | "hoa_staff" | "admin", extra: object = {}) {
  const id = randomUUID();
  return db.user.create({ data: { clerkUserId: id, email: `${id}@example.invalid`, fullName: role, role, isVerified: true, ...extra } });
}

/** A service every home gets, billed to no resident, with three planned visits to one home. */
async function seed() {
  const tag = randomUUID();
  const [admin, manager, last, next] = [
    await user("admin", { adminAccess: { create: { email: `${tag}@example.invalid`, status: "active", level: "admin" } } }),
    await user("hoa_staff"), await user("homeowner"), await user("homeowner"),
  ];
  const community = await db.community.create({ data: { name: tag, type: "hoa", hoaProfile: { create: { legalName: tag, addressLine1: "1 Fixture St", locality: "Austin", region: "TX", postalCode: "78758", totalHomes: 1, latitude: 30.4, longitude: -97.7, addressVerificationStatus: "verified" } } } });
  await db.communityStaffAssignment.create({ data: { communityId: community.id, userId: manager.id, role: "hoa_manager", status: "active" } });
  const unit = await db.communityUnit.create({ data: { communityId: community.id, label: "1003" } });
  const lastStay = await db.communityMembership.create({ data: { communityId: community.id, userId: last.id, unitId: unit.id, status: "active", joinedAt: daysAgo(60) } });
  const provider = await db.user.create({ data: { clerkUserId: `${tag}-provider`, email: `${tag}-provider@example.invalid`, fullName: "Provider", role: "provider", isVerified: true,
    providerProfile: { create: { companyName: "Provider", trades: ["cleaning"], accountStatus: "active", licenseNumber: tag, licenseState: "TX", insuranceProvider: "Insurer", insurancePolicyNumber: tag } },
    providerServiceAreas: { create: { label: "Area", centerLatitude: 30.4, centerLongitude: -97.7, radiusMiles: 10, postalCodes: [] } } } });
  for (const kind of ["license", "insurance"] as const) {
    await storeProviderCredential(provider.id, kind, new Blob([`%PDF-1.7\n${kind}\n%%EOF`], { type: "application/pdf" }));
    const profile = await db.providerProfile.findUniqueOrThrow({ where: { userId: provider.id }, include: { licenseDocument: true, insuranceDocument: true } });
    const document = (kind === "license" ? profile.licenseDocument : profile.insuranceDocument)!;
    await updateProviderAdministration(admin, provider.id, { [kind]: "verify", expectedUpdatedAt: profile.updatedAt.toISOString(), [`${kind}DocumentId`]: document.id, [`${kind}DocumentChecksum`]: document.checksum, [`${kind}ExpiresOn`]: "2099-12-31",
      ...(kind === "insurance" ? { insuranceCoverageCents: 100_000_000, insuranceAdditionalInsured: true } : {}) });
  }
  const requestId = await createHoaRequest(manager.id, community.id, hoaRequestCreateSchema.parse({ title: tag, category: "cleaning", description: "Every home gets this", kind: "compulsory_recurring", publish: true, recurrenceLabel: "Daily", recurrenceIntervalDays: 1, totalOccurrences: 3, biddingClosesAt: new Date(Date.now() + 3_600_000).toISOString() }));
  const bid = await submitBid(provider.id, requestId, bidSubmitSchema.parse({ amountCents: 10_000, pricingBasis: "total", scope: "Whole job", validUntil: new Date(Date.now() + 86_400_000).toISOString() }));
  const agreementId = await awardBid(manager.id, requestId, { bidId: bid.id, expectedBidVersion: bid.version });
  const visits = await db.serviceVisit.findMany({ where: { unitId: unit.id, occurrence: { agreementId } }, orderBy: { occurrence: { sequence: "asc" } } });
  const finish = async (index: number) => {
    const visit = visits[index];
    await saveDayPlan(provider.id, visit.occurrenceId, { publish: true, stops: [{ visitId: visit.id, stopRank: 1, windowStart: "10:00", windowEnd: "11:00" }] });
    await updateVisitStatus(provider.id, visit.id, { status: "completed", completionNote: "Used the OLD gate 1111" });
  };
  const moveIn = async (joinedAt = new Date()) => {
    await db.communityMembership.update({ where: { id: lastStay.id }, data: { status: "removed", isPrimary: false } });
    await db.communityMembership.create({ data: { communityId: community.id, userId: next.id, unitId: unit.id, status: "active", joinedAt } });
  };
  return { community, unit, manager, last, next, visits: visits.map((visit) => visit.id), finish, moveIn };
}

const shown = async (userId: string) => (await getResidentHoaHub(userId)).communities[0].myVisits.map((visit) => visit.id).sort();

describe("a home's visits after a new resident moves in", () => {
  it("shows the new resident only visits from their own time there", async () => {
    const f = await seed();
    await f.finish(0);
    expect(await shown(f.last.id)).toEqual([...f.visits].sort());
    await expect(listVisitPhotos(f.last.id, f.visits[0])).resolves.toMatchObject({ photos: [] });

    await f.moveIn();
    expect(await shown(f.next.id)).toEqual(f.visits.slice(1).sort());
    expect(JSON.stringify((await getResidentHoaHub(f.next.id)).communities[0].myVisits)).not.toContain("OLD gate");
    await expect(listVisitPhotos(f.next.id, f.visits[0])).rejects.toMatchObject({ status: 404 });
    await expect(createVisitReview(f.next.id, f.visits[0], { rating: 1, comment: "Not mine" })).rejects.toMatchObject({ status: 403 });

    // Their own first visit works as before.
    await f.finish(1);
    expect(await shown(f.next.id)).toEqual(f.visits.slice(1).sort());
    await expect(listVisitPhotos(f.next.id, f.visits[1])).resolves.toMatchObject({ photos: [] });
    await createVisitReview(f.next.id, f.visits[1], { rating: 5, comment: "Good" });
  });

  it("dates the stay by the invitation to this home when the resident was in the HOA before", async () => {
    const f = await seed();
    await f.finish(0);
    await f.moveIn(daysAgo(60));
    await db.communityInvitation.create({ data: { communityId: f.community.id, email: f.next.email, role: "homeowner", status: "accepted", unitId: f.unit.id, invitedByUserId: f.manager.id, acceptedByUserId: f.next.id, acceptedAt: new Date() } });
    expect(await shown(f.next.id)).toEqual(f.visits.slice(1).sort());
  });
});
