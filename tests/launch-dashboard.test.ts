import { describe, expect, it } from "vitest";
import { sortByClosestToStart, summarizeLaunchCommunity, type LaunchCommunityInput, type LaunchServiceInput } from "@/lib/launch-dashboard";

const service = (over: Partial<LaunchServiceInput> = {}): LaunchServiceInput => ({ requestId: "r1", requestStatus: "collecting_interest", serviceLabel: "Pool care", minHomes: null, joinedHomes: 0, quotesReceived: 0, quoteChosen: false, serviceActive: false, ...over });
const community = (over: Partial<LaunchCommunityInput> = {}): LaunchCommunityInput => ({ id: "c1", name: "Maple Ridge", type: "hoa", onboardingStatus: "residents_inviting", services: [service()], ...over });

describe("launch dashboard summary (#134)", () => {
  it("needs the request's own minimum, or one home when it sets none (what opening bidding enforces)", () => {
    const summary = summarizeLaunchCommunity(community({ services: [service({ joinedHomes: 0 }), service({ requestId: "r2", minHomes: 5, joinedHomes: 1 })] }));
    expect(summary.services.map((s) => [s.requestId, s.joinedHomes, s.neededHomes])).toEqual([["r1", 0, 1], ["r2", 1, 5]]);
    expect(summary.homesToStart).toBe(1);
    expect(summary.status).toBe("gathering");
  });

  it.each([
    ["no request yet", community({ services: [] }), "not_started", "Open a service request"],
    ["announcement not sent", community({ onboardingStatus: "manager_active" }), "gathering", "Send announcement"],
    ["enrolling, short of homes", community({ services: [service({ minHomes: 4, joinedHomes: 1 })] }), "gathering", "Find 3 more homes"],
    ["enrolling, enough homes", community({ services: [service({ minHomes: 4, joinedHomes: 4 })] }), "gathering", "Open bidding"],
    ["bidding, one quote", community({ services: [service({ requestStatus: "open_for_bids", joinedHomes: 3, quotesReceived: 1 })] }), "gathering", "Get 2 more quotes"],
    ["bidding, two quotes", community({ services: [service({ requestStatus: "open_for_bids", joinedHomes: 3, quotesReceived: 2 })] }), "gathering", "Get 1 more quote"],
    ["bidding, enough quotes", community({ services: [service({ requestStatus: "open_for_bids", joinedHomes: 3, quotesReceived: 3 })] }), "gathering", "Choose a quote"],
    ["bidding closed with quotes", community({ services: [service({ requestStatus: "bidding_closed", joinedHomes: 3, quotesReceived: 1 })] }), "gathering", "Choose a quote"],
    ["bidding closed without quotes", community({ services: [service({ requestStatus: "bidding_closed", joinedHomes: 3 })] }), "gathering", "No quotes: review request"],
    ["awarded, not started", community({ services: [service({ requestStatus: "awarded", joinedHomes: 3, quotesReceived: 2, quoteChosen: true })] }), "gathering", "Start service"],
    ["service live", community({ services: [service({ requestStatus: "in_progress", quoteChosen: true, joinedHomes: 4, serviceActive: true })] }), "active", "Grow active services"],
  ])("%s", (_name, input, status, step) => {
    const summary = summarizeLaunchCommunity(input);
    expect(summary.status).toBe(status);
    expect(summary.nextStep).toBe(step);
  });

  it("never asks for quotes while a request is still enrolling or bidding has closed", () => {
    for (const requestStatus of ["collecting_interest", "bidding_closed"]) {
      expect(summarizeLaunchCommunity(community({ services: [service({ requestStatus, joinedHomes: 3, quotesReceived: 0 })] })).nextStep).not.toMatch(/^Get \d+ more quote/);
    }
  });

  it("neighborhoods have no HOA announcement step", () => {
    const summary = summarizeLaunchCommunity(community({ type: "neighborhood", onboardingStatus: null, services: [service({ requestStatus: "open_for_bids", joinedHomes: 3, quotesReceived: 3 })] }));
    expect(summary.rollout).toBe("not_applicable");
    expect(summary.nextStep).toBe("Choose a quote");
  });

  it("bases the next step on the service closest to starting", () => {
    const summary = summarizeLaunchCommunity(community({ services: [service({ requestId: "far", minHomes: 6, joinedHomes: 0 }), service({ requestId: "near", serviceLabel: "Gardener", minHomes: 3, joinedHomes: 2 })] }));
    expect(summary.services[0].requestId).toBe("near");
    expect(summary.nextStep).toBe("Find 1 more home");
  });

  it("sorts gathering communities by homes still needed, then not started, then active", () => {
    const rows = [
      summarizeLaunchCommunity(community({ id: "active", name: "A", services: [service({ serviceActive: true, quoteChosen: true, joinedHomes: 3 })] })),
      summarizeLaunchCommunity(community({ id: "none", name: "B", services: [] })),
      summarizeLaunchCommunity(community({ id: "far", name: "C", services: [service({ minHomes: 5, joinedHomes: 0 })] })),
      summarizeLaunchCommunity(community({ id: "near", name: "D", services: [service({ minHomes: 5, joinedHomes: 3 })] })),
    ];
    expect(sortByClosestToStart(rows).map((row) => row.id)).toEqual(["near", "far", "none", "active"]);
  });
});

describe("launch interest sign-ups (#127 in #134)", () => {
  const base: LaunchCommunityInput = { id: "c1", name: "Willow", type: "hoa", onboardingStatus: "live", services: [] };

  it("lists services with the most sign-ups first and drops empty ones", () => {
    const community = summarizeLaunchCommunity({ ...base, interest: [
      { serviceKey: "solar_cleaning", serviceName: "Solar panel cleaning", count: 2 },
      { serviceKey: "pet_waste", serviceName: "Pet waste removal", count: 0 },
      { serviceKey: "gardener", serviceName: "Gardener", count: 4 },
      { serviceKey: "house_cleaning", serviceName: "House cleaning", count: 2 },
    ] });
    expect(community.interest.map((entry) => `${entry.serviceName} ${entry.count}`)).toEqual(["Gardener 4", "House cleaning 2", "Solar panel cleaning 2"]);
  });

  it("treats missing interest as none and leaves status and order unchanged", () => {
    const community = summarizeLaunchCommunity(base);
    expect(community.interest).toEqual([]);
    expect(community.status).toBe("not_started");
    expect(community.nextStep).toBe("Open a service request");
  });
});
