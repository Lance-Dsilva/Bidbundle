import { describe, expect, it } from "vitest";

import { countByStreet, serviceProgress, streetNameOf } from "@/lib/community-progress";

/** #129: public progress shows streets and counts, never house numbers. */
describe("streetNameOf", () => {
  it.each([
    ["11804 Cedar Lane", "Cedar Lane"],
    ["12B Maple Ridge, Unit 4", "Maple Ridge"],
    ["12-14 Oak St Apt 3", "Oak St"],
    ["900 Elm Ct #7", "Elm Ct"],
    ["  45   Birch   Way , Austin, TX", "Birch Way"],
  ])("%s → %s", (address, street) => expect(streetNameOf(address)).toBe(street));

  it.each([null, "", "  ", "12345", "PO Box 12345"])("drops %j", (address) => expect(streetNameOf(address)).toBeNull());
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
    expect(serviceProgress({ joinedHomes: 1, minimumHomes: 3, tiers, streets: [] })).toEqual({ homesToStart: 2, currentPerHomeCents: 17000, nextPerHomeCents: 15500, homesToNextTier: 5, streets: [] });
    expect(serviceProgress({ joinedHomes: 7, minimumHomes: 3, tiers, streets: [] })).toMatchObject({ homesToStart: 0, currentPerHomeCents: 15500, nextPerHomeCents: 13500, homesToNextTier: 3 });
    expect(serviceProgress({ joinedHomes: 12, minimumHomes: 3, tiers, streets: [] })).toMatchObject({ currentPerHomeCents: 13500, nextPerHomeCents: null, homesToNextTier: null });
  });

  it("shows no price before a quote is chosen or when the ladder is malformed", () => {
    expect(serviceProgress({ joinedHomes: 2, minimumHomes: null, tiers: null, streets: [] })).toMatchObject({ homesToStart: null, currentPerHomeCents: null });
    expect(serviceProgress({ joinedHomes: 2, minimumHomes: 3, tiers: [{ minHomes: 3, perHomeCents: 100 }, { minHomes: 2, perHomeCents: 200 }], streets: [] })).toMatchObject({ currentPerHomeCents: null });
  });
});
