// @vitest-environment jsdom
vi.mock("@/components/analytics/AnonymousObservation",()=>({AnonymousObservation:()=>null}));
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
const m=vi.hoisted(()=>({request:vi.fn()}));
vi.mock("@/lib/server/public-request-sharing",()=>({getPublicRequest:m.request}));
vi.mock("@/components/sharing/StartSharedEnrollment",()=>({StartSharedEnrollment:()=>null}));
import { HoaHomePage as HomePage } from "@/components/marketing/HoaHomePage";
import ResidentsPage from "@/app/residents/page";
import ProvidersPage from "@/app/providers/page";
import RequestSharePage from "@/app/c/[communitySlug]/r/[requestToken]/page";
beforeEach(()=>{vi.stubGlobal("matchMedia",vi.fn(()=>({matches:false,addEventListener:vi.fn(),removeEventListener:vi.fn()})));});
afterEach(()=>{cleanup();vi.unstubAllEnvs();vi.unstubAllGlobals();vi.resetAllMocks();});
function gates(guarantee:string,intake:string){vi.stubEnv("SERVICE_QUALITY_GUARANTEE",guarantee);vi.stubEnv("SERVICE_QUALITY_INTAKE",intake);}
const pages=[{name:"homepage",Page:HomePage},{name:"residents",Page:ResidentsPage}];
for(const {name,Page} of pages){
 it.each([["0","0"],["1","0"],["0","1"]])(`${name} suppresses promise unless BOTH release gates are enabled (%s/%s)`,(guarantee,intake)=>{
  gates(guarantee,intake);render(<Page/>);expect(screen.queryByRole("region",{name:"Bundleen guarantee"})).toBeNull();
  expect(screen.queryByText(/report it within 72 hours/)).toBeNull();
 });
 it(`${name} server-renders the existing scoped guarantee under both gates`,()=>{
  gates("1","1");const html=renderToStaticMarkup(<Page/>);expect(html).toContain("report it within 72 hours");
  render(<Page/>);const guarantee=screen.getByRole("region",{name:"Bundleen guarantee"});
  expect(within(guarantee).getByRole("heading",{name:"The Bundleen guarantee"})).toBeTruthy();
  expect(guarantee).toHaveTextContent("we’ll have it redone or refund that visit");
  expect(screen.getAllByRole("region",{name:"Bundleen guarantee"})).toHaveLength(1);
  expect(screen.getByRole("heading",{level:1})).toBeTruthy();
 });
}
it("keeps residents' future payment terms distinct from the enabled guarantee",()=>{
 gates("1","1");render(<ResidentsPage/>);
 expect(screen.getByText(/card-on-file payments after completed visits are planned/)).toBeTruthy();
 expect(screen.queryByText(/redo-or-refund policy are planned|guarantee terms will be published/)).toBeNull();
});
it("retains residents' planned guarantee wording while release remains off",()=>{
 gates("0","1");render(<ResidentsPage/>);expect(screen.getByText(/redo-or-refund policy are planned/)).toBeTruthy();
});
it("never leaks the resident guarantee onto provider marketing even with both flags enabled",()=>{
 gates("1","1");render(<ProvidersPage/>);expect(screen.queryByRole("region",{name:"Bundleen guarantee"})).toBeNull();expect(screen.queryByText(/report it within 72 hours/)).toBeNull();expect(screen.getByRole("heading",{level:1})).toBeTruthy();
});
it.each([["1","1",true],["0","1",false],["1","0",false]])("preserves shared-request placement and dual-gate behavior (%s/%s)",async(guarantee,intake,visible)=>{
 gates(guarantee,intake);m.request.mockResolvedValue({enrollmentAvailability:"open",service:"Pool cleaning",joinedHomes:2,minimumHomes:3,enrollmentClosesAt:null,priceLadder:null,providerName:null,verifiedBidders:1});
 render(await RequestSharePage({params:Promise.resolve({communitySlug:"public-community",requestToken:"public-request"})}));
 expect(!!screen.queryByRole("region",{name:"Bundleen guarantee"})).toBe(visible);
 expect(screen.getByRole("heading",{level:1})).toHaveTextContent("Pool cleaning for your community");
});
