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
  requestOptions: [] as any[],
  request: { id: "request-1", category: "pool_care", serviceTemplateKey: null, requiresPriceCommitment: false, priceCommitment: null, maxHomes: null, _count: { participations: 0 } } as any,
  transactions: 0,
}));

vi.mock("@/lib/server/db", () => ({
  db: {
    serviceCatalogStatus: { findMany: async () => [] },
    hoaServiceRequest: { findMany: async () => state.requestOptions, findFirst: async () => state.request },
    communityMembership: { findFirst: async () => state.membership },
    communityUnit: { findMany: async () => state.units.map(unit => ({postalCode:"92618",community:{type:"hoa",hoaProfile:null},...unit})) },
    community: { findMany: async () => state.communities, findFirst: async () => ({ id: "hoa-1", name: "Oak HOA" }) },
    serviceInterest: {
      upsert: async (args: Record<string, unknown>) => { state.upserts.push(args); return {}; },
      deleteMany: async (args: Record<string, unknown>) => { state.deletes.push(args); return { count: 1 }; },
      findMany: async (args: { where: { communityId: string } }) => state.pending.filter(row => row.communityId === args.where.communityId),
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
    requestOptions: [],
    request: { id: "request-1", category: "pool_care", serviceTemplateKey: null, requiresPriceCommitment: false, priceCommitment: null, maxHomes: null, _count: { participations: 0 } },
    communities: [], intents: [], outbox: [], marked: [], transactions: 0,
  });
});

describe("validation", () => {
  it("accepts only services in the catalog; the routes check the current status", () => {
    expect(residentServiceInterestSchema.safeParse({ serviceKey: "solar_cleaning" }).success).toBe(true);
    expect(residentServiceInterestSchema.safeParse({ serviceKey: "pool_care" }).success).toBe(true);
    expect(residentServiceInterestSchema.safeParse({ serviceKey: "nope" }).success).toBe(false);
    expect(residentServiceInterestSchema.safeParse({ serviceKey: "solar_cleaning", userId: "someone" }).success).toBe(false);
  });

  it("requires a visitor's email, street address and ZIP code", () => {
    const valid = visitorServiceInterestSchema.safeParse({
      serviceKey: "pet_waste", email: " Jo@Example.com ", addressLine1: " 12  Oak St ", postalCode: "92618",
    });
    expect(valid.success && valid.data).toEqual({ serviceKey: "pet_waste", email: "jo@example.com", addressLine1: "12 Oak St", postalCode: "92618" });
    expect(visitorServiceInterestSchema.safeParse({ serviceKey: "pet_waste", email: "jo@example.com", addressLine1: "12 Oak St", label: "12 Oak St", postalCode: "9261" }).success).toBe(false);
    expect(visitorServiceInterestSchema.safeParse({ serviceKey: "pet_waste", email: "jo", addressLine1: "12 Oak St", label: "12 Oak St", postalCode: "92618" }).success).toBe(false);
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
      { id: "unit-10", communityId: "hoa-2", addressLine1: "10 Oak St", label: "10 Oak St" },
      { id: "unit-12", communityId: "hoa-1", addressLine1: "12 Oak St", label: "12 Oak St" },
    ];
    await submitVisitorInterest(input);
    expect(state.upserts[0]!.create).toEqual({
      serviceKey: "pet_waste", email: "jo@example.com", addressLine1: "12 oak street", postalCode: "92618",
      communityId: "hoa-1", unitId: "unit-12",
    });
  });

  it("is kept without a community when the address is not on file", async () => {
    state.units = [{ id: "unit-10", communityId: "hoa-2", addressLine1: "10 Oak St", label: "10 Oak St" }];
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
      { serviceKey: "solar_cleaning", serviceName: "Solar panel cleaning", comingSoon: true, communityId: null, communityName: null, launchRequests: [], count: 1, waitingCount: 0, latestAt: "2026-12-05T00:00:00.000Z" },
      { serviceKey: "pet_waste", serviceName: "Pet waste removal", comingSoon: true, communityId: "hoa-1", communityName: "Oakwood HOA", launchRequests: [], count: 3, waitingCount: 0, latestAt: "2026-12-01T00:00:00.000Z" },
      { serviceKey: "pool_care", serviceName: "Pool care", comingSoon: false, communityId: "hoa-1", communityName: "Oakwood HOA", launchRequests: [], count: 2, waitingCount: 2, latestAt: "2026-11-01T00:00:00.000Z" },
    ]);
  });
});

describe("launch notices", () => {
  it("refuses a service that has not launched", async () => {
    await expect(sendServiceLaunchNotices("solar_cleaning", "hoa-1", "request-1")).rejects.toMatchObject({ status: 409 });
    await expect(sendServiceLaunchNotices("nope", "hoa-1", "request-1")).rejects.toMatchObject({ status: 404 });
    expect(state.transactions).toBe(0);
  });

  it("notifies each resident and visitor once and marks them notified", async () => {
    state.pending = [
      { id: "other", communityId: "hoa-2", userId: "other-user", user: { email: "other@example.com" } },
      { id: "i1", communityId: "hoa-1", userId: "user-1", email: null, user: { email: "res@example.com" } },
      { id: "i2", communityId: "hoa-1", userId: null, email: "jo@example.com", user: null },
    ];
    expect(await sendServiceLaunchNotices("pool_care", "hoa-1", "request-1")).toEqual({ notified: 2, remaining: 0 });

    expect(state.intents).toEqual([expect.objectContaining({
      userId: "user-1", email: "res@example.com", title: "Pool care is gathering homes in Oak HOA", dedupeKey: "service-launch:pool_care:hoa-1:user-1",
    })]);
    const visitorEmails = state.outbox[0]!.data as Array<Record<string, unknown>>;
    expect(visitorEmails).toEqual([expect.objectContaining({ kind: "notification_email", dedupeKey: "email:service-launch:pool_care:hoa-1:jo@example.com" })]);
    expect(state.outbox[0]!.skipDuplicates).toBe(true);
    expect(state.marked[0]).toMatchObject({ where: { id: { in: ["i1", "i2"] }, notifiedAt: null } });
    expect(state.transactions).toBe(1);
  });

  it("sends nothing when everyone was already notified", async () => {
    expect(await sendServiceLaunchNotices("pool_care", "hoa-1", "request-1")).toEqual({ notified: 0, remaining: 0 });
    expect(state.transactions).toBe(0);
  });
});


describe("launch targeting regression", () => {
  it("does not infer a unique home from a truncated postal-code scan", async () => {
    state.units = Array.from({ length: 5001 }, (_, index) => ({ id: `u${index}`, communityId: "hoa-1", addressLine1: `${index + 12} Oak St`, label: `${index + 12} Oak St` }));
    await submitVisitorInterest({ serviceKey: "pet_waste", email: "jo@example.com", addressLine1: "12 Oak St", postalCode: "92618" });
    expect(state.upserts[0]).toMatchObject({ create: { unitId: null, communityId: null } });
  });
  it.each([null, {category: "other"}, {category: "pool_care", requiresPriceCommitment: true}, {category: "pool_care", priceCommitment: {acceptedAt: null}}, {category: "pool_care", maxHomes: 1, _count: {participations: 1}}])("rejects unavailable or unrelated requests: %j", async request => {
    state.request = request && {...state.request, ...request};
    await expect(sendServiceLaunchNotices("pool_care", "hoa-1", "request-1")).rejects.toMatchObject({status: 409});
    expect(state.transactions).toBe(0);
  });
  it("matches apartment labels and leaves ambiguous overlaps unassigned", async () => {
    const input = {serviceKey: "pet_waste", email: "jo@example.com", addressLine1: "12 Oak Street Apt 4", postalCode: "92618"};
    state.units = [{id: "u4", communityId: "hoa-1", addressLine1: "12 Oak St", label: "12 Oak St, Unit 4"}];
    await submitVisitorInterest(input);
    expect(state.upserts[0]).toMatchObject({create:{unitId:"u4",communityId:"hoa-1"}});
    state.units.push({...state.units[0],id:"other",communityId:"hoa-2"});
    await submitVisitorInterest(input);
    expect(state.upserts[1]).toMatchObject({create:{unitId:null,communityId:null}});
  });
});

it("lists only matching available request options for each community", async () => {
  state.totals = [{serviceKey:"pool_care",communityId:"hoa-1",_count:{_all:1},_max:{createdAt:new Date()}}];
  state.communities = [{id:"hoa-1",name:"Oak HOA"}];
  state.requestOptions = [
    {...state.request,id:"open",title:"Weekly pool care",communityId:"hoa-1"},
    {...state.request,id:"other-community",title:"Other",communityId:"hoa-2"},
    {...state.request,id:"other-service",title:"Other",communityId:"hoa-1",serviceTemplateKey:"gardener"},
    {...state.request,id:"standard",title:"Standard pool care",communityId:"hoa-1",category:"pool",serviceTemplateKey:"pool_care"},
    {...state.request,id:"full",title:"Full",communityId:"hoa-1",maxHomes:1,_count:{participations:1}},
  ];
  expect((await listServiceInterestSummary())[0]?.launchRequests).toEqual([{id:"open",title:"Weekly pool care"},{id:"standard",title:"Standard pool care"}]);
});
