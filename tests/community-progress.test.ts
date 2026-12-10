import { describe, expect, it } from "vitest";

import { countByStreet, serviceProgress, streetNameOf } from "@/lib/community-progress";

/** #129: public progress shows streets and counts, never house numbers. */
describe("streetNameOf", () => {
  it.each(["12 Oak Street Lot A", "12 Oak Street Space B", "12 Oak Street Trailer C", "12 Oak Street Rear", "12 Oak Street Cabin D", "12 Oak Street Room E"])("withholds alphabetic dwelling identifiers in %s", (address) => {
    expect(streetNameOf(address)).toBeNull();
    expect(countByStreet([address])).toEqual([]);
  });
  it.each([
    ["11804 Cedar Lane", "Cedar Lane"],
    ["15 Oak St. NW", "Oak St. NW"],
    ["12B Maple Ridge, Unit 4", "Maple Ridge"],
    ["12-14 Oak St Apt 3", "Oak St"],
    ["900 Elm Ct #7", "Elm Ct"],
    ["12 Oak Street # 4", "Oak Street"],
    ["  45   Birch   Way , Austin, TX", "Birch Way"],
  ])("%s → %s", (address, street) => expect(streetNameOf(address)).toBe(street));

  it.each([null, "", "  ", "12345", "PO Box 12345", "12 1/2 Oak Street", "Apartment 4, 12 Oak Street", "12 Oak Street Building 2", "12 Oak Street Apt. 4", "12 Oak Street Annex"])("drops %j", (address) => expect(streetNameOf(address)).toBeNull());
});

describe("countByStreet", () => {
  it("groups case-insensitively, busiest first, and never returns a house number", () => {
    const streets = countByStreet(["1 Maple Ridge", "3 maple ridge", "8 Cedar Lane", null, "22 Maple Ridge, Unit 2"]);
    expect(streets).toEqual([{ street: "Maple Ridge", homes: 3 }, { street: "Cedar Lane", homes: 1 }]);
    expect(JSON.stringify(streets)).not.toMatch(/\d+ [A-Z]/);
  });
});

describe("serviceProgress", () => {
  const tiers = [{ minHomes: 1, perHomeCents: 17000 }, { minHomes: 6, perHomeCents: 15500 }, { minHomes: 10, perHomeCents: 13500 }];

  it("counts homes to start and the current and next tier", () => {
    expect(serviceProgress({ joinedHomes: 1, minimumHomes: 3, tiers, streets: [], pricing: { totalOccurrences: 1, fees: { feeBps: 0, feeMinCents: 0 } } })).toEqual({ homesToStart: 2, currentPerHomeCents: 17000, nextPerHomeCents: 15500, homesToNextTier: 5, streets: [] });
    expect(serviceProgress({ joinedHomes: 7, minimumHomes: 3, tiers, streets: [], pricing: { totalOccurrences: 1, fees: { feeBps: 0, feeMinCents: 0 } } })).toMatchObject({ homesToStart: 0, currentPerHomeCents: 15500, nextPerHomeCents: 13500, homesToNextTier: 3 });
    expect(serviceProgress({ joinedHomes: 12, minimumHomes: 3, tiers, streets: [], pricing: { totalOccurrences: 1, fees: { feeBps: 0, feeMinCents: 0 } } })).toMatchObject({ currentPerHomeCents: 13500, nextPerHomeCents: null, homesToNextTier: null });
  });

  it("shows no price before a quote is chosen or when the ladder is malformed", () => {
    expect(serviceProgress({ joinedHomes: 2, minimumHomes: null, tiers: null, streets: [] })).toMatchObject({ homesToStart: null, currentPerHomeCents: null });
    expect(serviceProgress({ joinedHomes: 2, minimumHomes: 3, tiers: [{ minHomes: 3, perHomeCents: 100 }, { minHomes: 2, perHomeCents: 200 }], streets: [] })).toMatchObject({ currentPerHomeCents: null });
  });
});

it("uses per-visit minimum fees, not one fee for the whole term", () => {
 expect(serviceProgress({joinedHomes: 1, minimumHomes: 1, tiers: [{minHomes:1,perHomeCents:1000}], streets: [], pricing:{totalOccurrences:4,fees:{feeBps:1000,feeMinCents:200}}}).currentPerHomeCents).toBe(1800);
});
it("withholds pricing when charge count is unknown", () => {
 expect(serviceProgress({joinedHomes:1,minimumHomes:1,tiers:[{minHomes:1,perHomeCents:1000}],streets:[]}).currentPerHomeCents).toBeNull();
});
