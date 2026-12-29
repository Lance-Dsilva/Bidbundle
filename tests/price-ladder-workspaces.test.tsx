// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { HoaRequestSummary } from "@/lib/hoa-types";
import type { NeighborhoodHub } from "@/lib/neighborhood-types";
const state = vi.hoisted(() => ({ hub: null as NeighborhoodHub | null }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/hooks/useNeighbourhood", () => ({ useNeighbourhood: () => ({ hub: state.hub, loading: false, error: null, busy: false, missingAddresses: null, act: vi.fn() }) }));
vi.mock("@/components/hoa/ProviderPolicyEditor", () => ({ ProviderPolicyEditor: () => null }));
import { HoaManagerWorkspace } from "@/components/hoa/HoaManagerWorkspace";
import { ResidentHoaWorkspace } from "@/components/hoa/ResidentHoaWorkspace";
import { NeighbourhoodWorkspace } from "@/components/homeowner/NeighbourhoodWorkspace";
const NOW = new Date("2026-11-28T12:00:00Z");
beforeEach(() => { vi.useFakeTimers({toFake:["Date"]}); vi.setSystemTime(NOW); });
afterEach(() => { cleanup(); vi.useRealTimers(); });
function request(overrides: Partial<HoaRequestSummary> = {}): HoaRequestSummary {
 return {id:"request",communityId:"community",title:"Lawn service",category:"cleaning",description:"Full-term lawn service",kind:"optional_group",recurrenceLabel:null,recurrenceIntervalDays:null,totalOccurrences:1,status:"collecting_interest",opensAt:null,enrollmentClosesAt:null,biddingClosesAt:null,startDate:null,minHomes:1,maxHomes:null,participantsLockedAt:null,awardedAt:null,joinedCount:2,declinedCount:0,bidCount:0,viewerResponse:null,createdAt:"2026-01-01T00:00:00Z",priceLadder:{tiers:[{minHomes:1,perHomeCents:12000},{minHomes:10,perHomeCents:10000}],guaranteedPerHomeCents:10000},...overrides};
}
function show(workspace: string, r: HoaRequestSummary) {
 const common={id:"community",name:"Oakwood",requests:[r],bidsByRequest:{},agreements:[],surveys:[]};
 if(workspace==="manager") return render(<HoaManagerWorkspace dashboard={{communities:[{...common,profile:null,activeMemberCount:2,units:[],invitations:[],occurrencesByAgreement:{}}]}} />);
 if(workspace==="resident") return render(<ResidentHoaWorkspace hub={{communities:[{...common,unitId:"unit",unitLabel:"1", residency: "own" as const,myVisits:[]}]}} />);
 state.hub={communityId:"community",communityName:"Oakwood",isManager:false,managerName:null,activeNeighbourCount:2,addressReady:true,requests:[{...r,minHomes:r.minHomes ?? 1,communityName:"Oakwood",categoryLabel:"Cleaning",budgetMinCents:null,budgetMaxCents:null,isOwner:false,createdByName:"Neighbour",permissions:{canRespond:false,canManage:false,canViewBids:false,canEdit:false},bids:null,participants:null,agreement:null,myVisits:[],occurrences:null}]};
 return render(<NeighbourhoodWorkspace />);
}
it.each(["manager","resident","neighborhood"])("%s retains accepted prices but no future unlock promise after award, lock, or deadline", (workspace) => {
 for(const override of [{status:"awarded" as const},{participantsLockedAt:NOW.toISOString()},{enrollmentClosesAt:NOW.toISOString()}]) {
  show(workspace,request(override));
  const ladder=within(screen.getByRole("region",{name:"Group price ladder"}));
  expect(ladder.getAllByRole("listitem")).toHaveLength(2);
  expect(ladder.getByText(/Recorded protected group price:/)).toHaveTextContent("$100.00");
  expect(ladder.queryByText(/to unlock|Your final price is set|Lowest group price unlocked/)).toBeNull();
  expect(ladder.getByText(/Enrollment is closed/)).toBeTruthy();
  cleanup();
 }
});
it.each(["manager","resident","neighborhood"])("%s preserves the open enrollment ladder and retained discount after withdrawals", (workspace) => {
 show(workspace,request());
 const ladder=within(screen.getByRole("region",{name:"Group price ladder"}));
 expect(ladder.getByRole("status")).toHaveTextContent("Lowest group price unlocked");
 expect(ladder.getByText(/Your protected group price:/)).toHaveTextContent("$100.00");
 expect(ladder.getByText(/never exceed/)).toBeTruthy();
});
