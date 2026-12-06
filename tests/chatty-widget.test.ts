import { describe, expect, it } from "vitest";
import { functionNames, makeWidget } from "@/lib/chatty";

const offers = [
  { provider: "Clearwater", monthly: 150, startDay: 11 },
  { provider: "Blue Current", monthly: 160, startDay: 4 },
];
describe("Chatty public evidence", () => {
  it.each(functionNames)("grounds %s in the same sample terms", (kind) => {
    const result = makeWidget(kind, [...offers].reverse());
    expect(result).toMatchObject({
      kind,
      earlier: "Blue Current",
      days: 7,
      premium: 200,
    });
    expect(result.note).toContain("$600 over the agreement");
  });
  it("refuses an incomplete comparison", () =>
    expect(() => makeWidget("compare_bids", offers.slice(0, 1))).toThrow());
});
