import { describe, expect, it } from "vitest";
import { getServiceTemplate } from "@/lib/service-templates/catalog";
import { cadenceLabel } from "@/lib/service-templates/display";

describe("cadenceLabel (#128)", () => {
  it("keeps a fixed cadence as it was", () => {
    expect(cadenceLabel(getServiceTemplate("pool_care")!)).toBe("Weekly, year-round");
  });

  it("lists the frequencies a resident can choose, in the template's order", () => {
    expect(cadenceLabel(getServiceTemplate("gardener")!)).toBe("Each home chooses: monthly, every 2 weeks (biweekly) or weekly, year-round");
  });
});

describe("what providers price (#128)", () => {
  it("says what the group prices are for and lists only priced extras", async () => {
    const { templateDisplay } = await import("@/lib/service-templates/display");
    expect(templateDisplay(getServiceTemplate("pool_care")!).basePriceFor).toEqual(["Pool size: Standard", "Attached spa: No"]);
    const gardener = templateDisplay(getServiceTemplate("gardener")!);
    expect(gardener.basePriceFor).toEqual(["Lawn size: No lawn", "Bushes and hedges to trim: None", "Beds to weed: None"]);
    expect(gardener.options.some((option) => option.questionKey === "frequency")).toBe(false);
    expect(gardener.priceUnit).toBe("per_home_per_visit");
  });
});
