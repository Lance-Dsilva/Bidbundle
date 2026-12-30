/** The announcement approval record (#124), against the real database guards. */
import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { PrismaClient } from "@/generated/prisma/client";

const injection = vi.hoisted(() => ({ db: null as PrismaClient | null }));
vi.mock("@/lib/server/db", () => ({ db: new Proxy({}, { get(_target, key) { const db = injection.db!; const value = Reflect.get(db, key); return typeof value === "function" ? value.bind(db) : value; } }) }));

import { approveAnnouncementKit, getAnnouncementKit } from "@/lib/server/announcement-kit";
import { getLaunchDashboard } from "@/lib/server/launch-dashboard";
import type { SessionUser } from "@/lib/server/auth";

let db: PrismaClient;
beforeAll(() => {
  db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.TEST_DATABASE_URL! }) });
  injection.db = db;
  vi.stubEnv("PUBLIC_REQUEST_SHARING", "1");
  vi.stubEnv("BUNDLEEN_APP_URL", "https://bundleen.com");
});
afterAll(async () => { vi.unstubAllEnvs(); await db?.$disconnect(); });

async function fixture() {
  const tag = randomUUID();
  const community = await db.community.create({ data: { name: "Oak Ridge", type: "hoa", publicShare: { create: { token: tag.replaceAll("-", "") } }, hoaProfile: { create: { legalName: tag, addressLine1: "1 Fixture St", locality: "Irvine", region: "CA", postalCode: "92602", totalHomes: 10, latitude: 33.7, longitude: -117.8, timezone: "America/Los_Angeles", addressVerificationStatus: "verified" } } } });
  const person = async (name: string, role: "hoa_manager" | "hoa_team") => {
    const row = await db.user.create({ data: { clerkUserId: `${tag}-${role}`, email: `${tag}-${role}@example.invalid`, fullName: name, role: "hoa_staff", isVerified: true } });
    await db.communityStaffAssignment.create({ data: { communityId: community.id, userId: row.id, role, status: "active" } });
    return { id: row.id, clerkUserId: row.clerkUserId, email: row.email, name, role: "hoa_staff", isVerified: true, adminAccessLevel: null, adminIsStaffAccount: false, adminPermissions: [] } as SessionUser;
  };
  const manager = await person("Morgan Lee", "hoa_manager");
  const team = await person("Team Member", "hoa_team");
  await db.hoaServiceRequest.create({ data: { communityId: community.id, createdByUserId: manager.id, title: "Pool care", category: "pool_care", description: "Fixture", kind: "optional_group", status: "collecting_interest", publicShare: { create: { token: `r${tag.replaceAll("-", "")}`.slice(0, 32) } } } });
  return { communityId: community.id, manager, team };
}
async function ready(user: SessionUser, communityId: string) {
  const kit = await getAnnouncementKit(user, communityId, "pool_care");
  if (kit.status !== "ready") throw new Error(`not ready: ${kit.reason}`);
  return kit.review!;
}

it("records the manager, the time and the exact text once, and asks again when the text changes", async () => {
  const f = await fixture();
  const input = async () => ({ communityId: f.communityId, serviceKey: "pool_care", textHash: (await ready(f.manager, f.communityId)).textHash });
  expect(await ready(f.team, f.communityId)).toMatchObject({ canApprove: false, approval: null, earlierApproval: null });
  await expect(approveAnnouncementKit(f.team, await input())).rejects.toMatchObject({ status: 403 });
  await expect(approveAnnouncementKit(f.manager, { ...(await input()), textHash: "0".repeat(64) })).rejects.toMatchObject({ status: 409 });

  const first = await input();
  const [one, two] = await Promise.all([approveAnnouncementKit(f.manager, first), approveAnnouncementKit(f.manager, first)]);
  expect(one).toEqual(two);
  expect(one.approvedByName).toBe("Morgan Lee");
  expect(Math.abs(Date.now() - Date.parse(one.approvedAt))).toBeLessThan(60_000);
  const rows = await db.communityAnnouncementApproval.findMany({ where: { communityId: f.communityId } });
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ approvedByUserId: f.manager.id, text: { email: expect.stringContaining("Oak Ridge"), flyer: expect.any(String), post: expect.any(String) } });
  expect((await ready(f.team, f.communityId)).approval).toEqual(one);

  await db.community.update({ where: { id: f.communityId }, data: { name: "Oak Ridge Estates" } });
  expect(await ready(f.manager, f.communityId)).toMatchObject({ approval: null, earlierApproval: one });
  await approveAnnouncementKit(f.manager, await input());
  expect(await db.communityAnnouncementApproval.count({ where: { communityId: f.communityId } })).toBe(2);
});

it("keeps the record unchanged in the database, also when the manager's account is deleted", async () => {
  const f = await fixture();
  const { textHash } = await ready(f.manager, f.communityId);
  const data = { id: randomUUID(), communityId: f.communityId, serviceKey: "pool_care", textHash, text: {}, approvedByUserId: f.team.id, approvedByName: "Team Member" };
  await expect(db.communityAnnouncementApproval.create({ data })).rejects.toThrow(/active manager/);
  await approveAnnouncementKit(f.manager, { communityId: f.communityId, serviceKey: "pool_care", textHash });
  const where = { communityId_serviceKey_textHash: { communityId: f.communityId, serviceKey: "pool_care", textHash } };
  await expect(db.communityAnnouncementApproval.update({ where, data: { approvedByName: "Changed" } })).rejects.toThrow(/permanent record/);
  await expect(db.communityAnnouncementApproval.update({ where, data: { approvedByUserId: null } })).rejects.toThrow(/permanent record/);
  await expect(db.communityAnnouncementApproval.delete({ where })).rejects.toThrow(/permanent record/);

  await db.hoaServiceRequest.deleteMany({ where: { communityId: f.communityId } });
  await db.communityStaffAssignment.deleteMany({ where: { userId: f.manager.id } });
  await db.user.delete({ where: { id: f.manager.id } });
  expect(await db.communityAnnouncementApproval.findUnique({ where })).toMatchObject({ approvedByUserId: null, approvedByName: "Morgan Lee" });
  await db.community.delete({ where: { id: f.communityId } });
  expect(await db.communityAnnouncementApproval.count({ where: { communityId: f.communityId } })).toBe(0);
});

it("shows the approval and the last resident email on the launch dashboard (#134)", async () => {
  const [sent, waiting] = [await fixture(), await fixture()];
  const { textHash } = await ready(sent.manager, sent.communityId);
  const approval = await approveAnnouncementKit(sent.manager, { communityId: sent.communityId, serviceKey: "pool_care", textHash });
  const log = (communityId: string, metadata: { unitCount: number; category: string }) =>
    db.adminAuditLog.create({ data: { id: randomUUID(), action: "broadcast_sent", targetType: "community", targetId: communityId, communityId, metadata } });
  const email = await log(sent.communityId, { unitCount: 4, category: "shared_request" });
  // Emails that reached nobody, or were about something else, are not announcements.
  await log(waiting.communityId, { unitCount: 0, category: "shared_request" });
  await log(waiting.communityId, { unitCount: 9, category: "maintenance" });

  const { communities } = await getLaunchDashboard();
  const row = (id: string) => communities.find((community) => community.id === id);
  expect(row(sent.communityId)).toMatchObject({ rollout: "started", emailedAt: email.createdAt.toISOString(), approvals: [{ serviceKey: "pool_care", approvedAt: approval.approvedAt }] });
  expect(row(waiting.communityId)).toMatchObject({ rollout: "not_started", emailedAt: null, approvals: [] });
});
