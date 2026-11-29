// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const m=vi.hoisted(()=>({auth:vi.fn(),metrics:vi.fn(),claims:vi.fn(),grant:vi.fn(),finite:vi.fn(),recurring:vi.fn(),fetch:vi.fn()}));
vi.mock("@/lib/server/auth",()=>({requireRole:m.auth}));
vi.mock("@/lib/server/service-quality-metrics",()=>({serviceQualityMetrics:m.metrics}));
vi.mock("@/lib/server/db",()=>({db:{serviceQualityClaim:{findMany:m.claims},adminAccessGrant:{findUnique:m.grant},stripeTestRefund:{findMany:m.finite},recurringChargeRefund:{findMany:m.recurring}}}));
vi.mock("@/components/hoa/QualityEvidence",()=>({QualityEvidence:()=>null}));
vi.mock("next/navigation",()=>({useRouter:()=>({refresh:vi.fn()})}));
import QualityPage from "@/app/app/admin/quality/page";
function claim(kind:"finite"|"recurring"){return{id:`claim-${kind}`,reason:`${kind}_service`,resolution:"refund_pending",providerResponse:null,ticketId:`ticket-${kind}`,refundOperationId:kind==="finite"?"finite-approved":null,recurringRefundOperationId:kind==="recurring"?"recurring-approved":null,redoVisitId:null};}
beforeEach(()=>{
 vi.resetAllMocks();vi.stubGlobal("fetch",m.fetch);m.auth.mockResolvedValue({id:"owner"});m.metrics.mockResolvedValue({thresholdBps:2000,minimumVisits:5,providers:[]});
 m.grant.mockResolvedValue({level:"owner",status:"active",isStaffAccount:false});m.claims.mockResolvedValue([]);m.finite.mockResolvedValue([{id:"finite-approved",amountCents:400}]);m.recurring.mockResolvedValue([{id:"recurring-approved",amountCents:600}]);m.fetch.mockResolvedValue(Response.json({resolution:"refund_pending",executed:false}));
});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
it.each([["finite",400,"finite-approved"],["recurring",600,"recurring-approved"]] as const)("reloads an existing %s refund using its persisted operation and immutable amount",async(kind,amount,id)=>{
 m.claims.mockResolvedValue([claim(kind)]);render(await QualityPage());
 const input=screen.getByLabelText("Refund amount (USD)");expect(input).toHaveValue(amount/100);expect(input).toBeDisabled();
 fireEvent.change(screen.getByLabelText("Approval note"),{target:{value:"Retry approved compensation"}});fireEvent.click(screen.getByRole("button",{name:"Retry approved refund"}));await screen.findByText(/processing remains pending/);
 expect(JSON.parse(m.fetch.mock.calls[0][1].body)).toEqual({action:"refund",operationId:id,amountCents:amount,note:"Retry approved compensation"});
 expect(m.claims.mock.calls[0][0].select).toMatchObject({refundOperationId:true,recurringRefundOperationId:true});
 expect(m.auth).toHaveBeenCalledWith(["admin"],"/app/admin/quality");
});
it("keeps the two refund ledgers separate even when their operation IDs happen to match",async()=>{
 m.claims.mockResolvedValue([{...claim("finite"),refundOperationId:"same-id"},{...claim("recurring"),recurringRefundOperationId:"same-id"}]);
 m.finite.mockResolvedValue([{id:"same-id",amountCents:400}]);m.recurring.mockResolvedValue([{id:"same-id",amountCents:600}]);render(await QualityPage());
 const finite=screen.getByRole("heading",{name:"finite service"}).closest("section")!,recurring=screen.getByRole("heading",{name:"recurring service"}).closest("section")!;
 expect(within(finite).getByLabelText("Refund amount (USD)")).toHaveValue(4);expect(within(recurring).getByLabelText("Refund amount (USD)")).toHaveValue(6);
 expect(m.recurring).toHaveBeenCalledWith({where:{id:{in:["same-id"]}},select:{id:true,amountCents:true}});
});
it("does not create a new operation when the persisted recurring ledger row cannot be loaded",async()=>{
 m.claims.mockResolvedValue([claim("recurring")]);m.recurring.mockResolvedValue([]);render(await QualityPage());
 expect(screen.getByRole("alert")).toHaveTextContent("approved refund amount is unavailable");expect(screen.getByRole("button")).toBeDisabled();fireEvent.submit(screen.getByRole("button").closest("form")!);expect(m.fetch).not.toHaveBeenCalled();
});
it("fails closed when a claim refers to both refund ledgers",async()=>{
 m.claims.mockResolvedValue([{...claim("finite"),recurringRefundOperationId:"recurring-approved"}]);render(await QualityPage());
 expect(screen.getByRole("alert")).toHaveTextContent("billing review");expect(screen.queryByRole("button")).toBeNull();expect(m.fetch).not.toHaveBeenCalled();
});
it.each([{level:"admin",status:"active",isStaffAccount:false},{level:"owner",status:"revoked",isStaffAccount:false},{level:"owner",status:"active",isStaffAccount:true}])("preserves execution visibility restrictions %j",async grant=>{
 m.claims.mockResolvedValue([claim("recurring")]);m.grant.mockResolvedValue(grant);render(await QualityPage());expect(screen.queryByRole("button",{name:"Retry approved refund"})).toBeNull();expect(m.fetch).not.toHaveBeenCalled();
});
it("refreshes the actual page in place to the server's newly persisted recurring operation",async()=>{
 m.claims.mockResolvedValue([{...claim("recurring"),recurringRefundOperationId:null}]);m.fetch.mockRejectedValueOnce(new Error("Response lost"));
 const view=render(await QualityPage());fireEvent.change(screen.getByLabelText("Refund amount (USD)"),{target:{value:"3.33"}});fireEvent.change(screen.getByLabelText("Approval note"),{target:{value:"Approved compensation retry"}});fireEvent.click(screen.getByRole("button",{name:"Execute approved refund"}));await screen.findByText("Response lost");
 m.claims.mockResolvedValue([claim("recurring")]);view.rerender(await QualityPage());
 expect(screen.getByLabelText("Refund amount (USD)")).toHaveValue(6);fireEvent.click(screen.getByRole("button",{name:"Retry approved refund"}));await screen.findByText(/processing remains pending/);
 expect(JSON.parse(m.fetch.mock.calls[1][1].body)).toMatchObject({operationId:"recurring-approved",amountCents:600});
});
