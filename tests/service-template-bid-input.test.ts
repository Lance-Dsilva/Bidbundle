import { describe, expect, it } from "vitest";
import { bidSubmitSchema, hoaRequestCreateSchema } from "@/lib/validation/hoa";

const rateCardBid = {
  pricingBasis: "rate_card",
  rateCard: { serviceKey: "pool_care", tierCents: { "3_5": 17_000, "6_9": 15_500, "10_19": 13_500, "20_plus": 11_500 }, adjustmentCents: {} },
  validUntil: "2027-01-31T00:00:00.000Z",
  proposedStartDate: null, estimatedDurationLabel: null, exclusions: null, cadenceLabel: null,
};
const totalBid = { amountCents: 10_001, pricingBasis: "total", scope: "Whole job", proposedStartDate: null, estimatedDurationLabel: null, exclusions: null, cadenceLabel: null, validUntil: null };

describe("bid input for service-template requests (#122)", () => {
  it("accepts a rate card without a whole-job total or a scope", () => {
    expect(bidSubmitSchema.safeParse(rateCardBid).success).toBe(true);
  });

  it.each([
    ["no rate card", { ...rateCardBid, rateCard: undefined }],
    ["a whole-job total as well", { ...rateCardBid, amountCents: 100 }],
    ["no expiry date", { ...rateCardBid, validUntil: null }],
    ["the provider's own scope", { ...rateCardBid, scope: "Skim only" }],
    ["the provider's own exclusions", { ...rateCardBid, exclusions: "Everything" }],
  ])("refuses a rate-card bid with %s", (_name, input) => {
    expect(bidSubmitSchema.safeParse(input).success).toBe(false);
  });

  it("keeps whole-job bids as before, and refuses a rate card on them", () => {
    expect(bidSubmitSchema.safeParse(totalBid).success).toBe(true);
    expect(bidSubmitSchema.safeParse({ ...totalBid, scope: undefined }).success).toBe(false);
    expect(bidSubmitSchema.safeParse({ ...totalBid, rateCard: rateCardBid.rateCard }).success).toBe(false);
  });
});

describe("request input", () => {
  const base = { title: "Pool care", category: "pool_care", description: "Weekly pool care", kind: "optional_group" };
  it("accepts a service template key on an optional request, with no enrollment window", () => {
    expect(hoaRequestCreateSchema.safeParse({ ...base, serviceTemplateKey: "pool_care" }).success).toBe(true);
    expect(hoaRequestCreateSchema.safeParse({ ...base, serviceTemplateKey: "pool_care", publish: true, biddingClosesAt: "2027-02-01T12:00:00.000Z" }).success).toBe(true);
  });
  it.each([
    ["publishing without a bidding deadline", { ...base, serviceTemplateKey: "pool_care", publish: true }],
    ["an enrollment window", { ...base, serviceTemplateKey: "pool_care", enrollmentClosesAt: "2027-01-01T00:00:00.000Z" }],
    ["home limits", { ...base, serviceTemplateKey: "pool_care", minHomes: 3 }],
  ])("refuses a standard service with %s", (_name, input) => {
    expect(hoaRequestCreateSchema.safeParse(input).success).toBe(false);
  });
  it.each([
    ["a compulsory request", { ...base, kind: "compulsory_recurring", recurrenceLabel: "Weekly", serviceTemplateKey: "pool_care" }],
    ["a malformed key", { ...base, serviceTemplateKey: "Pool Care!" }],
  ])("refuses a template on %s", (_name, input) => {
    expect(hoaRequestCreateSchema.safeParse(input).success).toBe(false);
  });
});
