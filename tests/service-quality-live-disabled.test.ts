import { afterEach, beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
 recurringLine:vi.fn(), claim: { findUnique: vi.fn(), findUniqueOrThrow: vi.fn(), update: vi.fn() }, payment: vi.fn(), refund: vi.fn(), visit: vi.fn(), createVisit: vi.fn(),
 user: vi.fn(), raw: vi.fn(), ticket: vi.fn(), message: vi.fn(), event: vi.fn(), notify: vi.fn(), occurrence: vi.fn(), max: vi.fn(),
}));
vi.mock("@/lib/server/db", () => { const tx = { user: {findUnique: m.user, findMany: async () => []}, outboxEvent: {createMany: vi.fn()}, recurringChargeLine:{findUnique:m.recurringLine}, $queryRaw: m.raw, serviceQualityClaim: m.claim, stripeTestPayment: { findUnique: m.payment }, stripeTestRefund: { findUnique: m.refund }, serviceVisit: { findUnique: m.visit, findUniqueOrThrow: m.visit, create: m.createVisit }, supportTicket: { update: m.ticket }, supportTicketMessage: { create: m.message }, supportTicketEvent: { create: m.event }, notification: { createMany: m.notify }, serviceOccurrence: { aggregate: m.max, create: m.occurrence } }; return { db: { ...tx, $transaction: (fn: (tx: unknown) => unknown) => fn(tx) } }; });
import { scheduleQualityRedo } from "@/lib/server/service-quality-resolution";
const claim = { id: "claim", visitId: "visit", ticketId: "ticket", requesterUserId: "reporter", providerUserId: "provider", financialPayerUserId: "original", resolution: "refund_pending", refundOperationId: null, redoVisitId: null, resolvedAt: null };
beforeEach(() => { vi.resetAllMocks(); m.recurringLine.mockResolvedValue(null); m.claim.findUnique.mockResolvedValue({ visitId: "visit" }); m.claim.findUniqueOrThrow.mockResolvedValue({ ...claim }); m.payment.mockResolvedValue({ residentUserId: "original", currency: "usd" }); });
import { requestStripeTestRefund, reserveStripeTestRefund, retryStripeTestRefund, processStripeTestRefund } from "@/lib/server/stripe-test-refunds";
import { db } from "@/lib/server/db";
beforeEach(() => {
 vi.stubEnv("STRIPE_MODE", "live");
 vi.stubEnv("NEXT_PUBLIC_STRIPE_MODE", "live");
 vi.stubEnv("STRIPE_PAYMENTS_ENABLED", "0");
 m.user.mockResolvedValue({role: "admin", isVerified: true, email: "owner@example.test", adminAccess: {status: "active", level: "owner", isStaffAccount: false, email: "owner@example.test"}});
 m.claim.findUniqueOrThrow.mockResolvedValue({...claim, resolution:"redo_pending"});
 m.visit.mockResolvedValue({id:"visit", status:"completed", occurrence:{agreementId:"agreement",agreement:{status:"active"}}, unitId:"unit", billingPayerUserId:"original"});
 m.max.mockResolvedValue({_max:{sequence:2}}); m.occurrence.mockResolvedValue({id:"occurrence"}); m.createVisit.mockResolvedValue({id:"redo"});
});
afterEach(() => vi.unstubAllEnvs());
it("allows the verified owner to schedule a no-charge redo while live payments are disabled", async () => {
 await expect(scheduleQualityRedo("owner","claim",new Date(Date.now()+86400000),"Approved")).resolves.toMatchObject({redoVisitId:"redo"});
 expect(m.createVisit).toHaveBeenCalledWith({data:expect.objectContaining({allocatedVisitCents:0,redoOfVisitId:"visit",billingPayerUserId:"original"})});
 expect(m.payment).not.toHaveBeenCalled();
 expect(m.refund).not.toHaveBeenCalled();
});
it.each([null, {role:"homeowner"}, {role:"admin",isVerified:false}])("still rejects unauthorized redo callers", async user => {
 m.user.mockResolvedValue(user);
 await expect(scheduleQualityRedo("other","claim",new Date(Date.now()+86400000),"Approved")).rejects.toMatchObject({status:403});
 expect(m.createVisit).not.toHaveBeenCalled();
});
it("keeps refund creation, reservation and retry unavailable",async()=>{
 const refund={id:"op",amountCents:100,reason:"service_quality" as const};
 await expect(requestStripeTestRefund("owner","visit",refund)).rejects.toMatchObject({status:503});
 await expect(reserveStripeTestRefund(db as never,"owner","visit",refund)).rejects.toMatchObject({status:503});
 await expect(retryStripeTestRefund("owner","visit","op")).rejects.toMatchObject({status:503});
 await expect(processStripeTestRefund("op")).rejects.toMatchObject({status:503});
 expect(m.payment).not.toHaveBeenCalled();expect(m.refund).not.toHaveBeenCalled();
});
