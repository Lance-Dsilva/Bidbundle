import { describe, expect, it } from "vitest";
import { salesTaxRule } from "@/lib/sales-tax";
import { getServiceTemplate } from "@/lib/service-templates/catalog";

describe("sales tax rules (#145)", () => {
  it.each(["CA", " ca ", "California"])("knows pool care and gardening are not taxed in %s, each with a source", (region) => {
    for (const service of ["pool_care", "gardener"]) {
      expect(salesTaxRule(region, service)).toMatchObject({ taxable: false, source: expect.stringMatching(/^https:\/\/cdtfa\.ca\.gov\//) });
    }
  });

  it("has no rule where nobody checked the tax", () => {
    expect(salesTaxRule("TX", "pool_care")).toBeNull();
    expect(salesTaxRule("CA", "pest_control")).toBeNull();
    expect(salesTaxRule("CA", "toString")).toBeNull();
    expect(salesTaxRule(null, "pool_care")).toBeNull();
    expect(salesTaxRule("CA", undefined)).toBeNull();
  });

  it("rests on scopes that sell no goods to the resident", () => {
    expect(getServiceTemplate("pool_care")!.scope).toContain("All chemicals included");
    expect(getServiceTemplate("gardener")!.notIncluded).toContain("Planting and new landscaping");
  });
});
