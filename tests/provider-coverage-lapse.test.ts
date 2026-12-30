import { describe, expect, it, vi } from "vitest";
import { approvedProviderVerification } from "./fixtures/provider-verification";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/server/hoa", () => ({ HoaWorkflowError: class extends Error {} }));
import { coverageLapse, NEW_HOA_INSURANCE } from "@/lib/server/provider-coverage-lapse";

const past = new Date("2020-01-01");
const profile = (change: object = {}) => ({ accountStatus: "active", ...approvedProviderVerification(), ...change }) as unknown as Parameters<typeof coverageLapse>[0];

describe("provider coverage (#146)", () => {
  it("lets a covered provider work", () => expect(coverageLapse(profile(), NEW_HOA_INSURANCE)).toBeNull());
  it.each([
    ["account", { accountStatus: "suspended" }], ["license", { licenseExpiresAt: past }], ["license", { licenseVerifiedAt: null }],
    ["insurance", { insuranceExpiresAt: past }],
  ])("stops work over the %s", (reason, change) => expect(coverageLapse(profile(change), null)).toBe(reason));
  it("applies the HOA's own insurance requirements", () => {
    expect(coverageLapse(profile(), { minimumInsuranceCoverageCents: 200_000_000, requiresAdditionalInsured: false })).toBe("policy");
  });
  it("asks new HOAs' providers for $1 million and to name the HOA as additional insured", () => {
    expect(NEW_HOA_INSURANCE).toEqual({ minimumInsuranceCoverageCents: 100_000_000, requiresAdditionalInsured: true });
  });
});
