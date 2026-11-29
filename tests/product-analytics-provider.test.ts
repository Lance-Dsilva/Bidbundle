import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { approvedProviderVerification } from "./fixtures/provider-verification";
const m = vi.hoisted(() => ({ profile: vi.fn(), consent: vi.fn(), upsert: vi.fn(), query: vi.fn(), transaction: vi.fn() }));
vi.mock("@/lib/server/db", () => ({ db: { providerProfile: { findUnique: m.profile }, $transaction: m.transaction } }));
import { captureProviderVerified } from "@/lib/server/product-analytics-provider";
import { ANALYTICS_CONSENT_VERSION } from "@/lib/analytics/events";
const now = new Date("2026-11-28T12:00:00Z");
function profile() { return { ...approvedProviderVerification(), userId: "provider", user: { role: "provider" }, updatedAt: now, licenseVerifiedAt: new Date("2026-11-20"), insuranceVerifiedAt: new Date("2026-11-27") }; }
beforeEach(() => {
 vi.useFakeTimers();vi.setSystemTime(now);vi.resetAllMocks();
 vi.stubEnv("PRODUCT_ANALYTICS_ENABLED","1");vi.stubEnv("POSTHOG_PROJECT_KEY","phc_fixture");vi.stubEnv("POSTHOG_HOST","https://us.i.posthog.com");
 m.profile.mockResolvedValue(profile());m.consent.mockResolvedValue({allowed:true,version:ANALYTICS_CONSENT_VERSION,epoch:"epoch",grantedAt:new Date("2026-11-01")});
 m.transaction.mockImplementation(fn=>fn({$queryRaw:m.query,productAnalyticsConsent:{findUnique:m.consent},productAnalyticsEvent:{upsert:m.upsert}}));
});
afterEach(()=>{vi.useRealTimers();vi.unstubAllEnvs();});
it("uses provider consent, original completion time and only role; repeat capture deduplicates",async()=>{
 await captureProviderVerified("provider",now);await captureProviderVerified("provider",now);
 expect(m.consent).toHaveBeenCalledWith({where:{userId:"provider"}});
 expect(m.upsert.mock.calls[0][0].create).toMatchObject({userId:"provider",event:"provider_verified",occurredAt:new Date("2026-11-27"),properties:{role:"provider"},consentEpoch:"epoch"});
 expect(m.upsert.mock.calls[0][0].create.properties).toEqual({role:"provider"});expect(m.upsert.mock.calls[1][0]).toEqual(m.upsert.mock.calls[0][0]);
});
it.each(["missing","foreign","role","changed","partial","expired","claim","document","future","invalid"])("suppresses %s evidence",async kind=>{
 const p=profile();if(kind==="missing")m.profile.mockResolvedValue(null);
 else {if(kind==="foreign")p.userId="other";if(kind==="role")p.user.role="homeowner";if(kind==="changed")p.updatedAt=new Date(now.getTime()+1);
 if(kind==="partial")Object.assign(p,{insuranceVerifiedAt:null});if(kind==="expired")p.licenseExpiresAt=new Date("2020-01-01");if(kind==="claim")p.licenseNumber="changed";if(kind==="document")p.insuranceDocument.credentialReviewStatus="pending";if(kind==="future")p.insuranceVerifiedAt=new Date("2099-01-01");if(kind==="invalid")p.insuranceVerifiedAt=new Date(NaN);m.profile.mockResolvedValue(p);}
 await captureProviderVerified("provider",now);expect(m.upsert).not.toHaveBeenCalled();
});
it.each(["absent","revoked","regrant"])("respects %s consent",async kind=>{
 m.consent.mockResolvedValue(kind==="absent"?null:{allowed:kind!=="revoked",version:ANALYTICS_CONSENT_VERSION,epoch:"new",grantedAt:new Date("2026-11-28")});await captureProviderVerified("provider",now);expect(m.upsert).not.toHaveBeenCalled();
});
it("does not read provider data while analytics is disabled",async()=>{vi.stubEnv("PRODUCT_ANALYTICS_ENABLED","0");await captureProviderVerified("provider",now);expect(m.profile).not.toHaveBeenCalled();});
it("keeps optional lookup or enqueue failure from failing the review",async()=>{m.profile.mockRejectedValueOnce(new Error("unavailable"));await expect(captureProviderVerified("provider",now)).resolves.toBeUndefined();m.transaction.mockRejectedValueOnce(new Error("unavailable"));await expect(captureProviderVerified("provider",now)).resolves.toBeUndefined();});
