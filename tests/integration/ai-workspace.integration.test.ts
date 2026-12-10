import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { PrismaClient } from "@/generated/prisma/client";
import { runTool } from "@/lib/server/ai/tools";
import { getHoaManagerDashboard } from "@/lib/server/hoa-market";

vi.mock("@/lib/server/db", () => ({
  get db() { return client; },
}));

const client = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.TEST_DATABASE_URL, max: 1 }) });
const uid = randomUUID();
const managed = randomUUID();
const foreign = randomUUID();
const scope = { userId: uid, role: "hoa_staff" as const, isAdmin: false };

beforeAll(async () => {
  if (!process.env.TEST_DATABASE_URL) throw new Error("Set TEST_DATABASE_URL to an isolated test database.");
  await client.user.create({ data: { id: uid, clerkUserId: uid, email: `${uid}@example.test`, fullName: "Test staff", role: "hoa_staff" } });
  for (const id of [managed, foreign]) {
    await client.community.create({ data: { id, name: id, type: "hoa" } });
    await client.hoaServiceRequest.create({ data: { communityId: id, createdByUserId: uid, title: id, description: "Service scope", category: "gardening", kind: "optional_group", status: "open_for_bids" } });
  }
  await client.communityStaffAssignment.create({ data: { userId: uid, communityId: managed, role: "hoa_manager" } });
});

afterAll(async () => {
  await client.community.deleteMany({ where: { id: { in: [managed, foreign] } } });
  await client.user.deleteMany({ where: { id: uid } });
  await client.$disconnect();
});

it("returns only assigned HOA rows and resolves the same records on the filtered dashboard", async () => {
  const lookup = (communityId: string) => runTool("show_workspace", scope, JSON.stringify({ view: "hoa-requests", communityId, status: "open" }));
  const result = await lookup(managed);
  expect(result.data).toMatchObject({ requests: [{ title: managed }] });
  expect(result.action).toEqual({ view: "hoa-requests", communityId: managed, status: "open" });
  const dashboard = await getHoaManagerDashboard(uid, { communityId: managed, status: "open" });
  expect(dashboard.communities.map(c => c.id)).toEqual([managed]);
  expect(dashboard.communities[0].requests.map(r => r.title)).toEqual([managed]);
  await expect(lookup(foreign)).rejects.toThrow(/access/i);
  const other = await client.hoaServiceRequest.findFirstOrThrow({ where: { communityId: foreign } });
  await expect(runTool("show_workspace", scope, JSON.stringify({ view: "hoa-bids", communityId: managed, requestId: other.id }))).rejects.toThrow();
});
