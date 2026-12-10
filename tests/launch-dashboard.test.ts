import { describe, expect, it } from "vitest";
import { sortByClosestToStart, summarizeLaunchCommunity, type LaunchCommunityInput, type LaunchServiceInput } from "@/lib/launch-dashboard";

const service = (over: Partial<LaunchServiceInput> = {}): LaunchServiceInput => ({ requestId: "r1", serviceLabel: "Pool care", minHomes: null, joinedHomes: 0, quotesReceived: 0, quoteChosen: false, serviceActive: false, ...over });
const community = (over: Partial<LaunchCommunityInput> = {}): LaunchCommunityInput => ({ id: "c1", name: "Maple Ridge", type: "hoa", onboardingStatus: "residents_inviting", services: [service()], ...over });

describe("launch dashboard summary (#134)", () => {
  it("needs 3 homes by default and the request's own minimum when set", () => {
    const summary = summarizeLaunchCommunity(community({ services: [service({ joinedHomes: 2 }), service({ requestId: "r2", minHomes: 5, joinedHomes: 1 })] }));
    expect(summary.services.map((s) => [s.joinedHomes, s.neededHomes])).toEqual([[2, 3], [1, 5]]);
    expect(summary.homesToStart).toBe(1);
    expect(summary.status).toBe("gathering");
  });

  it.each([
    ["no request yet", community({ services: [] }), "not_started", "Open a service request"],
    ["announcement not sent", community({ onboardingStatus: "manager_active" }), "gathering", "Send announcement"],
    ["one quote", community({ services: [service({ quotesReceived: 1 })] }), "gathering", "Get 2 more quotes"],
    ["two quotes", community({ services: [service({ quotesReceived: 2 })] }), "gathering", "Get 1 more quote"],
    ["enough quotes", community({ services: [service({ quotesReceived: 3 })] }), "gathering", "Choose a quote"],
    ["chosen, short of homes", community({ services: [service({ quotesReceived: 2, quoteChosen: true, joinedHomes: 1 })] }), "gathering", "Find 2 more homes"],
    ["chosen and enough homes", community({ services: [service({ quotesReceived: 2, quoteChosen: true, joinedHomes: 3 })] }), "gathering", "Start service"],
    ["service live", community({ services: [service({ quoteChosen: true, joinedHomes: 4, serviceActive: true })] }), "active", "Grow active services"],
  ])("%s", (_name, input, status, step) => {
    const summary = summarizeLaunchCommunity(input);
    expect(summary.status).toBe(status);
    expect(summary.nextStep).toBe(step);
  });

  it("neighborhoods have no HOA announcement step", () => {
    const summary = summarizeLaunchCommunity(community({ type: "neighborhood", onboardingStatus: null, services: [service({ quotesReceived: 3 })] }));
    expect(summary.rollout).toBe("not_applicable");
    expect(summary.nextStep).toBe("Choose a quote");
  });

  it("bases the next step on the service closest to starting", () => {
    const summary = summarizeLaunchCommunity(community({ services: [service({ requestId: "far", joinedHomes: 0 }), service({ requestId: "near", serviceLabel: "Gardener", joinedHomes: 2, quotesReceived: 3, quoteChosen: true })] }));
    expect(summary.services[0].requestId).toBe("near");
    expect(summary.nextStep).toBe("Find 1 more home");
  });

  it("sorts gathering communities by homes still needed, then not started, then active", () => {
    const rows = [
      summarizeLaunchCommunity(community({ id: "active", name: "A", services: [service({ serviceActive: true, quoteChosen: true, joinedHomes: 3 })] })),
      summarizeLaunchCommunity(community({ id: "none", name: "B", services: [] })),
      summarizeLaunchCommunity(community({ id: "far", name: "C", services: [service({ joinedHomes: 0 })] })),
      summarizeLaunchCommunity(community({ id: "near", name: "D", services: [service({ joinedHomes: 2 })] })),
    ];
    expect(sortByClosestToStart(rows).map((row) => row.id)).toEqual(["near", "far", "none", "active"]);
  });
});
