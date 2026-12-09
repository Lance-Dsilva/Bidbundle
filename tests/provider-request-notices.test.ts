import { beforeEach, expect, it, vi } from "vitest";
import { approvedProviderVerification } from "./fixtures/provider-verification";

/**
 * #128: which providers are told about a newly open request. A standard service
 * can reach more than one trade (the gardener reaches lawn care and landscaping),
 * and the notice must follow the same rule as the feed and bid submission.
 */
type Row = Record<string, unknown>;
const state = vi.hoisted(() => ({ providers: [] as Row[] }));

vi.mock("@/lib/server/db", () => ({
  db: {
    providerProfile: { findMany: async () => state.providers },
    providerCommunityApproval: { findMany: async () => [] },
    community: { findUnique: async () => ({ type: "hoa", name: "Test HOA", hoaProfile: {
      latitude: 30.402, longitude: -97.7266, addressVerificationStatus: "verified", postalCode: "78758", locality: "Austin", region: "TX",
    } }) },
  },
}));

import { eligibleProviderIntentsForRequest } from "@/lib/server/hoa-market";

function provider(id: string, trades: string[]): Row {
  return {
    ...approvedProviderVerification(), trades, notifyNewJobs: true,
    user: { id, email: `${id}@example.com`, providerServiceAreas: [{ centerLatitude: 30.4, centerLongitude: -97.72, radiusMiles: 15, postalCodes: [] }] },
  };
}

beforeEach(() => {
  state.providers = [provider("landscaper", ["Landscaping"]), provider("mower", ["Lawn care"]), provider("pool", ["Pool care"])];
});

const request = (category: string, serviceTemplateKey: string | null) => eligibleProviderIntentsForRequest({
  requestId: "request-1", communityId: "hoa-1", communityName: "Test HOA", title: "Gardener", category, serviceTemplateKey,
  biddingClosesAt: new Date(Date.now() + 86_400_000),
});

it("tells lawn care and landscaping providers about a gardener request, and no one else", async () => {
  expect((await request("lawn", "gardener")).map((intent) => intent.userId).sort()).toEqual(["landscaper", "mower"]);
});

it("keeps a plain lawn request to lawn care providers", async () => {
  expect((await request("lawn", null)).map((intent) => intent.userId)).toEqual(["mower"]);
});

it("keeps pool care to pool providers", async () => {
  expect((await request("pool_care", "pool_care")).map((intent) => intent.userId)).toEqual(["pool"]);
});

it("follows the request's frozen template once it has one", async () => {
  const intents = await eligibleProviderIntentsForRequest({
    requestId: "request-1", communityId: "hoa-1", communityName: "Test HOA", title: "Gardener", category: "lawn",
    serviceTemplateKey: "gardener", serviceTemplateSnapshot: { alsoMatches: [] }, biddingClosesAt: new Date(Date.now() + 86_400_000),
  });
  expect(intents.map((intent) => intent.userId)).toEqual(["mower"]);
});
