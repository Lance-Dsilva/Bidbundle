import { beforeEach, describe, expect, it, vi } from "vitest";

/** #127: "I'm interested" in coming-soon services. */

const state = vi.hoisted(() => ({
  membership: null as Record<string, unknown> | null,
  units: [] as Array<Record<string, unknown>>,
  upserts: [] as Array<Record<string, unknown>>,
  deletes: [] as Array<Record<string, unknown>>,
  pending: [] as Array<Record<string, unknown>>,
  totals: [] as Array<Record<string, unknown>>,
  waiting: [] as Array<Record<string, unknown>>,
  communities: [] as Array<Record<string, unknown>>,
  intents: [] as Array<Record<string, unknown>>,
  outbox: [] as Array<Record<string, unknown>>,
  marked: [] as Array<Record<string, unknown>>,
  transactions: 0,
}));

vi.mock("@/lib/server/db", () => ({
  db: {
    communityMembership: { findFirst: async () => state.membership },
    communityUnit: { findMany: async () => state.units },
    community: { findMany: async () => state.communities },
    serviceInterest: {
      upsert: async (args: Record<string, unknown>) => { state.upserts.push(args); return {}; },
      deleteMany: async (args: Record<string, unknown>) => { state.deletes.push(args); return { count: 1 }; },
      findMany: async () => state.pending,
      groupBy: async (args: { where?: unknown }) => (args.where ? state.waiting : state.totals),
      updateMany: (args: Record<string, unknown>) => { state.marked.push(args); return { kind: "mark" }; },
      count: async () => 0,
    },
    outboxEvent: { createMany: (args: Record<string, unknown>) => { state.outbox.push(args); return { kind: "outbox" }; } },
    $transaction: async (ops: unknown[]) => { state.transactions += 1; return ops; },
  },
}));

vi.mock("@/lib/server/notifications", () => ({
  absoluteAppUrl: (path: string) => `https://bundleen.test${path}`,
  scheduleOutboxDrain: () => undefined,
  buildPreferenceAwareNotificationOps: async (intents: Array<Record<string, unknown>>) => {
    state.intents.push(...intents);
    return intents.length ? [{ kind: "notifications" }] : [];
  },
}));

import {
  addResidentInterest,
  listServiceInterestSummary,
  removeResidentInterest,
  sendServiceLaunchNotices,
  submitVisitorInterest,
} from "@/lib/server/service-interest";
import { residentServiceInterestSchema, visitorServiceInterestSchema } from "@/lib/service-interest";

beforeEach(() => {
  Object.assign(state, {
    membership: null, units: [], upserts: [], deletes: [], pending: [], totals: [], waiting: [],
    communities: [], intents: [], outbox: [], marked: [], transactions: 0,
  });
});

describe("validation", () => {
  it("takes interest only in coming-soon catalog services", () => {
    expect(residentServiceInterestSchema.safeParse({ serviceKey: "solar_cleaning" }).success).toBe(true);
    expect(residentServiceInterestSchema.safeParse({ serviceKey: "pool_care" }).success).toBe(false);
    expect(residentServiceInterestSchema.safeParse({ serviceKey: "nope" }).success).toBe(false);
    expect(residentServiceInterestSchema.safeParse({ serviceKey: "solar_cleaning", userId: "someone" }).success).toBe(false);
  });

  it("requires a visitor's email, street address and ZIP code", () => {
    const valid = visitorServiceInterestSchema.safeParse({
      serviceKey: "pet_waste", email: " Jo@Example.com ", addressLine1: " 12  Oak St ", postalCode: "92618",
    });
    expect(valid.success && valid.data).toEqual({ serviceKey: "pet_waste", email: "jo@example.com", addressLine1: "12 Oak St", postalCode: "92618" });
    expect(visitorServiceInterestSchema.safeParse({ serviceKey: "pet_waste", email: "jo@example.com", addressLine1: "12 Oak St", postalCode: "9261" }).success).toBe(false);
    expect(visitorServiceInterestSchema.safeParse({ serviceKey: "pet_waste", email: "jo", addressLine1: "12 Oak St", postalCode: "92618" }).success).toBe(false);
  });
});

describe("resident interest", () => {
  it("is tied to the resident's home and community", async () => {
    state.membership = { communityId: "hoa-1", unitId: "unit-4" };
    await addResidentInterest("user-1", "solar_cleaning");
    expect(state.upserts[0]).toEqual({
      where: { serviceKey_userId: { serviceKey: "solar_cleaning", userId: "user-1" } },
      create: { serviceKey: "solar_cleaning", userId: "user-1", communityId: "hoa-1", unitId: "unit-4" },
      update: { communityId: "hoa-1", unitId: "unit-4" },
    });
  });

  it("is still recorded for a resident not yet in a community", async () => {
    await addResidentInterest("user-1", "solar_cleaning");
    expect(state.upserts[0]!.create).toEqual({ serviceKey: "solar_cleaning", userId: "user-1", communityId: null, unitId: null });
  });

  it("can be removed, scoped to the resident", async () => {
    await removeResidentInterest("user-1", "solar_cleaning");
    expect(state.deletes[0]).toEqual({ where: { userId: "user-1", serviceKey: "solar_cleaning" } });
  });
});

describe("visitor interest", () => {
  const input = { serviceKey: "pet_waste", email: "jo@example.com", addressLine1: "12 oak street", postalCode: "92618" };

  it("matches the address to a community however it is written", async () => {
    state.units = [
      { id: "unit-10", communityId: "hoa-2", addressLine1: "10 Oak St" },
      { id: "unit-12", communityId: "hoa-1", addressLine1: "12 Oak St" },
    ];
    await submitVisitorInterest(input);
    expect(state.upserts[0]!.create).toEqual({
      serviceKey: "pet_waste", email: "jo@example.com", addressLine1: "12 oak street", postalCode: "92618",
      communityId: "hoa-1", unitId: "unit-12",
    });
  });

  it("is kept without a community when the address is not on file", async () => {
    state.units = [{ id: "unit-10", communityId: "hoa-2", addressLine1: "10 Oak St" }];
    await submitVisitorInterest(input);
    expect(state.upserts[0]!.create).toMatchObject({ communityId: null, unitId: null });
    expect(state.upserts[0]!.where).toEqual({ serviceKey_email: { serviceKey: "pet_waste", email: "jo@example.com" } });
  });
});

describe("admin summary", () => {
  it("counts per service per community, newest first", async () => {
    state.totals = [
      { serviceKey: "pet_waste", communityId: "hoa-1", _count: { _all: 3 }, _max: { createdAt: new Date("2026-12-01") } },
      { serviceKey: "solar_cleaning", communityId: null, _count: { _all: 1 }, _max: { createdAt: new Date("2026-12-05") } },
      { serviceKey: "pool_care", communityId: "hoa-1", _count: { _all: 2 }, _max: { createdAt: new Date("2026-11-01") } },
    ];
    state.waiting = [{ serviceKey: "pool_care", communityId: "hoa-1", _count: { _all: 2 } }];
    state.communities = [{ id: "hoa-1", name: "Oakwood HOA" }];

    expect(await listServiceInterestSummary()).toEqual([
      { serviceKey: "solar_cleaning", serviceName: "Solar panel cleaning", comingSoon: true, communityId: null, communityName: null, count: 1, waitingCount: 0, latestAt: "2026-12-05T00:00:00.000Z" },
      { serviceKey: "pet_waste", serviceName: "Pet waste removal", comingSoon: true, communityId: "hoa-1", communityName: "Oakwood HOA", count: 3, waitingCount: 0, latestAt: "2026-12-01T00:00:00.000Z" },
      { serviceKey: "pool_care", serviceName: "Pool care", comingSoon: false, communityId: "hoa-1", communityName: "Oakwood HOA", count: 2, waitingCount: 2, latestAt: "2026-11-01T00:00:00.000Z" },
    ]);
  });
});

describe("launch notices", () => {
  it("refuses a service that has not launched", async () => {
    await expect(sendServiceLaunchNotices("solar_cleaning")).rejects.toMatchObject({ status: 409 });
    await expect(sendServiceLaunchNotices("nope")).rejects.toMatchObject({ status: 404 });
    expect(state.transactions).toBe(0);
  });

  it("notifies each resident and visitor once and marks them notified", async () => {
    state.pending = [
      { id: "i1", userId: "user-1", email: null, user: { email: "res@example.com" } },
      { id: "i2", userId: null, email: "jo@example.com", user: null },
    ];
    expect(await sendServiceLaunchNotices("pool_care")).toEqual({ notified: 2, remaining: 0 });

    expect(state.intents).toEqual([expect.objectContaining({
      userId: "user-1", email: "res@example.com", title: "Pool care is now available", dedupeKey: "service-launch:pool_care:user-1",
    })]);
    const visitorEmails = state.outbox[0]!.data as Array<Record<string, unknown>>;
    expect(visitorEmails).toEqual([expect.objectContaining({ kind: "notification_email", dedupeKey: "email:service-launch:pool_care:jo@example.com" })]);
    expect(state.outbox[0]!.skipDuplicates).toBe(true);
    expect(state.marked[0]).toMatchObject({ where: { id: { in: ["i1", "i2"] }, notifiedAt: null } });
    expect(state.transactions).toBe(1);
  });

  it("sends nothing when everyone was already notified", async () => {
    expect(await sendServiceLaunchNotices("pool_care")).toEqual({ notified: 0, remaining: 0 });
    expect(state.transactions).toBe(0);
  });
});
