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
vi.mock("@/lib/server/hoa-units", () => ({ unitLabelSuffix: (unit: string) => `Unit ${unit}` }));
vi.mock("@/lib/server/db", () => {
  const tx = {
    communityAddressRequest: {
      findFirst: async () => state.request,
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
      community: {
        findMany: async () => state.communities,
        findUnique: async () => state.community,
        update: async (args: Record<string, unknown>) => { state.communityUpdates.push(args); return {}; },
      },
      communityAddressRequest: {
        ...tx.communityAddressRequest,
        upsert: async (args: Record<string, unknown>) => { state.upserts.push(args); return {}; },
      },
      $transaction: async (fn: (client: typeof tx) => unknown) => fn(tx),
    },
  };
});

import { decideAddressRequest, setCommunityBoundary, submitAddressRequest } from "@/lib/server/community-address-requests";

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
    expect(await decideAddressRequest("admin-1", "c1", "r1", "approve")).toEqual({ status: "approved", unitId: "new-unit" });
    expect(state.created[0]!.data).toMatchObject({ communityId: "c1", label: "12 Oak St, Unit 4", addressLine1: "12 Oak St", addressVerificationStatus: "verified" });
    expect(state.updates[0]).toMatchObject({ where: { id: "r1", communityId: "c1", status: "pending" }, data: { status: "approved", reviewedByUserId: "admin-1" } });
    expect(state.updates[1]).toMatchObject({ data: { unitId: "new-unit" } });
  });

  it("declining records the decision only", async () => {
    state.request = pending;
    expect(await decideAddressRequest("admin-1", "c1", "r1", "decline")).toEqual({ status: "declined", unitId: null });
    expect(state.created).toHaveLength(0);
  });

  it("refuses a request that was already decided or belongs elsewhere", async () => {
    state.request = { ...pending, status: "approved" };
    await expect(decideAddressRequest("admin-1", "c1", "r1", "approve")).rejects.toMatchObject({ status: 409 });
    state.request = null;
    await expect(decideAddressRequest("admin-1", "c2", "r1", "approve")).rejects.toMatchObject({ status: 404 });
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
    expect(await decideAddressRequest("admin","c1","r1","approve")).toEqual({status:"approved",unitId:"u4"});
    expect(state.created).toHaveLength(0);
  });
  it("does not choose between duplicate effective addresses", async () => {
    state.request=pending; state.units=[inherited,{...inherited,id:"duplicate"}];
    await expect(decideAddressRequest("admin","c1","r1","approve")).rejects.toMatchObject({status:409});
    expect(state.created).toHaveLength(0);
  });
  it("does not create a home after a truncated scan", async () => {
    state.request=pending; state.units=Array.from({length:20001},(_,index)=>({...inherited,id:String(index),label:`Unit ${index+10}`}));
    await expect(decideAddressRequest("admin","c1","r1","approve")).rejects.toMatchObject({status:409});
    expect(state.created).toHaveLength(0);
  });
  it("keeps same-community street matches when postal metadata is missing", async () => {
    state.request=pending;state.units=[{id:"u4",label:"Unit 4",addressLine1:"12 Oak St",postalCode:null}];
    expect(await decideAddressRequest("admin","c1","r1","approve")).toEqual({status:"approved",unitId:"u4"});
    expect(state.created).toHaveLength(0);
  });
});
