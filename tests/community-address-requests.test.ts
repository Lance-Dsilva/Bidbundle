import { beforeEach, describe, expect, it, vi } from "vitest";

/** #143: request to be added, and admin approval. */

const square = [[-117.75, 33.68], [-117.74, 33.68], [-117.74, 33.69], [-117.75, 33.69], [-117.75, 33.68]];
const boundary = { type: "MultiPolygon", coordinates: [[square]] };

const state = vi.hoisted(() => ({
  location: null as Record<string, unknown> | null,
  ambiguous: false,
  communities: [] as Array<Record<string, unknown>>,
  units: [] as Array<Record<string, unknown>>,
  request: null as Record<string, unknown> | null,
  upserts: [] as Array<Record<string, unknown>>,
  updates: [] as Array<Record<string, unknown>>,
  created: [] as Array<Record<string, unknown>>,
  communityUpdates: [] as Array<Record<string, unknown>>,
  community: { id: "c1", status: "active" } as Record<string, unknown> | null,
  invited: [] as Array<Record<string, unknown>>,
  inviteError: null as Error | null,
  notices: [] as Array<Record<string, unknown>>,
  sharing: true,
  waiting: false,
  share: null as Record<string, unknown> | null,
}));

vi.mock("@/lib/server/address-verification", () => {
  class AddressAmbiguousError extends Error {}
  return {
    AddressAmbiguousError,
    resolveForStorage: async () => {
      if (state.ambiguous) throw new AddressAmbiguousError("pick one");
      return state.location;
    },
  };
});
vi.mock("@/lib/server/hoa", () => ({
  HoaWorkflowError: class extends Error { constructor(message: string, public status = 409) { super(message); } },
  inviteRequestedResident: async (input: Record<string, unknown>) => { if (state.inviteError) throw state.inviteError; state.invited.push(input); },
}));
vi.mock("@/lib/server/notifications", () => ({ enqueueNotifications: async (items: Array<Record<string, unknown>>) => { state.notices.push(...items); } }));
vi.mock("@/lib/server/public-request-sharing", () => ({ publicSharingEnabled: () => state.sharing }));
vi.mock("@/lib/server/hoa-units", () => ({ unitLabelSuffix: (unit: string) => `Unit ${unit}` }));
vi.mock("@/lib/server/db", () => {
  const tx = {
    communityAddressRequest: {
      findFirst: async () => state.request && { community: { type: "neighborhood" }, ...state.request },
      updateMany: async (args: Record<string, unknown>) => { state.updates.push(args); return { count: 1 }; },
      update: async (args: Record<string, unknown>) => { state.updates.push(args); return {}; },
    },
    communityUnit: {
      findMany: async () => state.units.map(unit => ({postalCode: "92618", community:{type:"hoa",hoaProfile:null}, ...unit})),
      create: async (args: Record<string, unknown>) => { state.created.push(args); return { id: "new-unit" }; },
    },
  };
  return {
    db: {
      ...tx,
      communityPublicShare: { findUnique: async () => state.share },
      user: { findMany: async () => [{ id: "admin-1", email: "admin@bundleen.test" }] },
      community: {
        findMany: async () => state.communities,
        findUnique: async () => state.community,
        update: async (args: Record<string, unknown>) => { state.communityUpdates.push(args); return {}; },
      },
      communityAddressRequest: {
        ...tx.communityAddressRequest,
        upsert: async (args: Record<string, unknown>) => { state.upserts.push(args); return { id: "r1" }; },
        createMany: async (args: Record<string, unknown>) => { state.upserts.push(args); return { count: 1 }; },
        updateMany: async (args: Record<string, unknown>) => { state.updates.push(args); return { count: state.waiting ? 0 : 1 }; },
        findUniqueOrThrow: async () => ({ id: "r1" }),
      },
      $transaction: async (fn: (client: typeof tx) => unknown) => fn(tx),
    },
  };
});

import { decideAddressRequest, setCommunityBoundary, submitAddressRequest, submitJoinRequest } from "@/lib/server/community-address-requests";

const input = { addressLine1: "12 oak street", unit: "4", locality: "Irvine", region: "CA", postalCode: "92618", email: null };

beforeEach(() => {
  Object.assign(state, {
    location: {
      latitude: 33.685, longitude: -117.745, formattedAddress: "12 Oak St, Irvine, CA 92618, USA", placeId: null, confidence: 1,
      addressLine1: "12 Oak St", addressLine2: null, locality: "Irvine", region: "CA", postalCode: "92618", country: "US",
    },
    ambiguous: false,
    communities: [{ id: "outside", boundary: { type: "Polygon", coordinates: [[[-100, 40], [-99, 40], [-99, 41], [-100, 40]]] } }, { id: "c1", boundary }],
    units: [], request: null, upserts: [], updates: [], created: [], communityUpdates: [],
    community: { id: "c1", status: "active" },
    invited: [], inviteError: null, notices: [], sharing: true, waiting: false,
    share: { community: { id: "c1", name: "Vista Grove HOA", type: "hoa", status: "active", boundary: null, hoaProfile: { postalCode: "92618-1234" } } },
  });
});

describe("submitAddressRequest", () => {
  it("queues a home inside a boundary that is missing from the list", async () => {
    state.units = [{ id: "u1", label: "12 Oak St, Unit 5", addressLine1: "12 Oak St" }];
    expect(await submitAddressRequest(input, "user-1")).toEqual({ status: "requested" });
    expect(state.upserts[0]).toMatchObject({
      where: { communityId_addressKey: { communityId: "c1", addressKey: expect.any(String) } },
      create: { communityId: "c1", addressLine1: "12 Oak St", unit: "4", formattedAddress: "12 Oak St, Irvine, CA 92618, USA", requesterUserId: "user-1" },
      update: {},
    });
  });

  it("says the home is on file when it is listed under different formatting", async () => {
    state.units = [{ id: "u1", label: "12 Oak St, Apt 4", addressLine1: "12 Oak Street" }];
    expect(await submitAddressRequest(input, null)).toEqual({ status: "on_file" });
    expect(state.upserts).toHaveLength(0);
  });

  it("stores nothing for an address outside every boundary", async () => {
    state.location = { ...state.location, latitude: 34, longitude: -118 };
    expect(await submitAddressRequest(input, null)).toEqual({ status: "outside" });
    expect(state.upserts).toHaveLength(0);
  });

  it("asks for a clearer address when it cannot be pinned down", async () => {
    state.ambiguous = true;
    await expect(submitAddressRequest(input, null)).rejects.toMatchObject({ status: 400 });
  });
});

describe("decideAddressRequest", () => {
  const pending = {
    id: "r1", communityId: "c1", status: "pending", addressKey: "12 oak st#4", addressLine1: "12 Oak St", unit: "4",
    locality: "Irvine", region: "CA", postalCode: "92618", latitude: 33.685, longitude: -117.745, formattedAddress: "12 Oak St, Irvine, CA 92618, USA",
  };

  it("approving adds the home to the address list", async () => {
    state.request = pending;
    expect(await decideAddressRequest({ id: "admin-1", email: "admin@bundleen.test" }, "c1", "r1", "approve", "https://bundleen.test/x")).toEqual({ status: "approved", unitId: "new-unit", invitedEmail: null });
    expect(state.created[0]!.data).toMatchObject({ communityId: "c1", label: "12 Oak St, Unit 4", addressLine1: "12 Oak St", addressVerificationStatus: "verified" });
    expect(state.updates[0]).toMatchObject({ where: { id: "r1", communityId: "c1", status: "pending" }, data: { status: "approved", reviewedByUserId: "admin-1" } });
    expect(state.updates[1]).toMatchObject({ data: { unitId: "new-unit" } });
  });

  it("declining records the decision only", async () => {
    state.request = pending;
    expect(await decideAddressRequest({ id: "admin-1", email: "admin@bundleen.test" }, "c1", "r1", "decline", "https://bundleen.test/x")).toEqual({ status: "declined", unitId: null, invitedEmail: null });
    expect(state.created).toHaveLength(0);
  });

  it("refuses a request that was already decided or belongs elsewhere", async () => {
    state.request = { ...pending, status: "approved" };
    await expect(decideAddressRequest({ id: "admin-1", email: "admin@bundleen.test" }, "c1", "r1", "approve", "https://bundleen.test/x")).rejects.toMatchObject({ status: 409 });
    state.request = null;
    await expect(decideAddressRequest({ id: "admin-1", email: "admin@bundleen.test" }, "c2", "r1", "approve", "https://bundleen.test/x")).rejects.toMatchObject({ status: 404 });
    expect(state.created).toHaveLength(0);
  });
});

describe("setCommunityBoundary", () => {
  it("stores the normalized MultiPolygon", async () => {
    expect(await setCommunityBoundary("c1", { type: "Polygon", coordinates: [square] })).toEqual({ polygonCount: 1, pointCount: 5 });
    expect(state.communityUpdates[0]).toEqual({ where: { id: "c1" }, data: { boundary } });
  });

  it("rejects bad GeoJSON and archived communities", async () => {
    await expect(setCommunityBoundary("c1", { type: "Point" })).rejects.toMatchObject({ status: 400 });
    state.community = { id: "c1", status: "archived" };
    await expect(setCommunityBoundary("c1", { type: "Polygon", coordinates: [square] })).rejects.toMatchObject({ status: 409 });
  });
});


describe("effective address regressions", () => {
  const inherited = {id:"inherited",communityId:"c1",label:"Unit 4",addressLine1:null,postalCode:null,community:{type:"hoa",hoaProfile:{addressLine1:"12 Oak St",postalCode:"92618"}}};
  it("recognizes an apartment inheriting the HOA address", async () => {
    state.units = [inherited];
    expect(await submitAddressRequest(input,null)).toEqual({status:"on_file"});
    expect(state.upserts).toHaveLength(0);
  });
  it("checks homes in all overlapping communities before choosing a queue", async () => {
    state.communities = [{id:"older",boundary},{id:"c1",boundary}];
    state.units = [inherited];
    expect(await submitAddressRequest(input,null)).toEqual({status:"on_file"});
    expect(state.upserts).toHaveLength(0);
  });
  it("does not infer absence from a truncated inventory scan", async () => {
    state.units = Array.from({length:20001},(_,index)=>({...inherited,id:String(index),label:`Unit ${index+10}`}));
    await expect(submitAddressRequest(input,null)).rejects.toMatchObject({status:409});
    expect(state.upserts).toHaveLength(0);
  });
  it("rejects overlapping boundaries when no home resolves the ambiguity", async () => {
    state.communities = [{id:"older",boundary},{id:"c1",boundary}];
    await expect(submitAddressRequest(input,null)).rejects.toMatchObject({status:409});
    expect(state.upserts).toHaveLength(0);
  });
});


describe("approval address-list safety", () => {
  const pending = {id:"r1",communityId:"c1",status:"pending",addressKey:"12 oak st #4",addressLine1:"12 Oak St",unit:"4",locality:"Irvine",region:"CA",postalCode:"92618-1234",latitude:33,longitude:-117,formattedAddress:"12 Oak St, Irvine"};
  const inherited = {id:"u4",label:"Unit 4",addressLine1:null,postalCode:null,community:{type:"hoa",hoaProfile:{addressLine1:"12 Oak Street",postalCode:"92618"}}};
  it("reuses an inherited apartment added after the request", async () => {
    state.request=pending; state.units=[inherited];
    expect(await decideAddressRequest({ id: "admin", email: "admin@bundleen.test" }, "c1", "r1", "approve", "https://bundleen.test/x")).toEqual({ status: "approved", unitId: "u4", invitedEmail: null });
    expect(state.created).toHaveLength(0);
  });
  it("does not choose between duplicate effective addresses", async () => {
    state.request=pending; state.units=[inherited,{...inherited,id:"duplicate"}];
    await expect(decideAddressRequest({ id: "admin", email: "admin@bundleen.test" }, "c1", "r1", "approve", "https://bundleen.test/x")).rejects.toMatchObject({status:409});
    expect(state.created).toHaveLength(0);
  });
  it("does not create a home after a truncated scan", async () => {
    state.request=pending; state.units=Array.from({length:20001},(_,index)=>({...inherited,id:String(index),label:`Unit ${index+10}`}));
    await expect(decideAddressRequest({ id: "admin", email: "admin@bundleen.test" }, "c1", "r1", "approve", "https://bundleen.test/x")).rejects.toMatchObject({status:409});
    expect(state.created).toHaveLength(0);
  });
  it("keeps same-community street matches when postal metadata is missing", async () => {
    state.request=pending;state.units=[{id:"u4",label:"Unit 4",addressLine1:"12 Oak St",postalCode:null}];
    expect(await decideAddressRequest({ id: "admin", email: "admin@bundleen.test" }, "c1", "r1", "approve", "https://bundleen.test/x")).toEqual({ status: "approved", unitId: "u4", invitedEmail: null });
    expect(state.created).toHaveLength(0);
  });
});

describe("asking to join from a community's sign-up page (#146)", () => {
  const join = { ...input, email: "r3@example.com", communityToken: "t".repeat(32) };
  const share = (over: Record<string, unknown>) => { state.share = { community: { ...(state.share!.community as object), ...over } }; };

  it("queues the request for that community and tells Bundleen staff, without the address", async () => {
    expect(await submitJoinRequest(join)).toEqual({ status: "requested" });
    expect(state.upserts[0]).toMatchObject({ data: [{ communityId: "c1", email: "r3@example.com", addressLine1: "12 Oak St", status: "pending" }], skipDuplicates: true });
    expect(state.notices).toEqual([expect.objectContaining({ userId: "admin-1", linkPath: "/app/admin/communities/c1", title: "A resident asked to join Vista Grove HOA" })]);
    expect(JSON.stringify(state.notices)).not.toMatch(/Oak/);
  });

  it("gives the same answer for a listed home, so it can't be used to find out who lives where", async () => {
    state.units = [{ id: "u1", label: "12 Oak St, Unit 4", addressLine1: "12 Oak St" }];
    expect(await submitJoinRequest(join)).toEqual({ status: "requested" });
    expect(state.upserts).toHaveLength(1);
  });

  it("does not let someone else's email replace a request that is waiting", async () => {
    state.waiting = true;
    await expect(submitJoinRequest(join)).rejects.toMatchObject({ status: 409 });
    expect(state.updates[0]).toMatchObject({ where: { communityId: "c1", OR: [{ status: { not: "pending" } }, { email: null }, { email: "r3@example.com" }] } });
    expect(state.notices).toHaveLength(0);
  });

  it("turns away an address outside the community", async () => {
    share({ hoaProfile: { postalCode: "90001" } });
    expect(await submitJoinRequest(join)).toEqual({ status: "outside" });
    share({ hoaProfile: { postalCode: "92618" }, boundary: { type: "Polygon", coordinates: [[[-100, 40], [-99, 40], [-99, 41], [-100, 40]]] } });
    expect(await submitJoinRequest(join)).toEqual({ status: "outside" });
    expect(state.upserts).toHaveLength(0);
    expect(state.notices).toHaveLength(0);
  });

  it("is closed when sharing is off, the link is unknown or the community is paused", async () => {
    state.sharing = false;
    await expect(submitJoinRequest(join)).rejects.toMatchObject({ status: 404 });
    state.sharing = true;
    share({ status: "archived" });
    await expect(submitJoinRequest(join)).rejects.toMatchObject({ status: 404 });
    state.share = null;
    await expect(submitJoinRequest(join)).rejects.toMatchObject({ status: 404 });
    expect(state.upserts).toHaveLength(0);
  });

  const asked = { id: "r1", communityId: "c1", status: "pending", addressKey: "12 oak st#4", addressLine1: "12 Oak St", unit: "4", locality: "Irvine", region: "CA", postalCode: "92618", latitude: 33.685, longitude: -117.745, formattedAddress: "12 Oak St", email: "r3@example.com", community: { type: "hoa" } };
  const decide = (decision: "approve" | "decline") => decideAddressRequest({ id: "admin-1", email: "admin@bundleen.test" }, "c1", "r1", decision, "https://bundleen.test/x");

  it("approving emails an invitation for that one home", async () => {
    state.request = asked;
    expect(await decide("approve")).toEqual({ status: "approved", unitId: "new-unit", invitedEmail: "r3@example.com" });
    expect(state.invited).toEqual([{ actorUserId: "admin-1", actorEmail: "admin@bundleen.test", communityId: "c1", email: "r3@example.com", unitId: "new-unit", requestUrl: "https://bundleen.test/x" }]);
  });

  it("invites nobody when declined, or when the request has no email", async () => {
    state.request = asked;
    await decide("decline");
    state.request = { ...asked, email: null };
    expect(await decide("approve")).toMatchObject({ status: "approved", invitedEmail: null });
    expect(state.invited).toHaveLength(0);
  });

  it("keeps the request waiting when the invitation can't be sent", async () => {
    state.request = asked;
    state.inviteError = new Error("This unit already has an active homeowner.");
    await expect(decide("approve")).rejects.toThrow("already has an active homeowner");
    expect(state.updates.at(-1)).toMatchObject({ where: { id: "r1", status: "approved" }, data: { status: "pending" } });
  });
});
