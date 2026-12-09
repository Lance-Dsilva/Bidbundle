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
