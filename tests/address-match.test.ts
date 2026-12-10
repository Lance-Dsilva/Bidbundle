import { describe, expect, it } from "vitest";
import { addressMatchKey, parseStreetAddress, unitFromLabel } from "@/lib/address-match";

describe("addressMatchKey", () => {
  it.each([
    ["12 Oak Street", "12 oak st"],
    ["12 Oak St.", "12 oak st"],
    ["12  OAK st", "12 oak st"],
    ["400 North Main Avenue", "400 n main ave"],
    ["400 N. Main Ave", "400 n main ave"],
  ])("normalizes %s", (input, key) => {
    expect(addressMatchKey(input)).toBe(key);
  });

  it("treats every unit format as the same home", () => {
    const keys = [
      addressMatchKey("12 Oak St Apt 4"),
      addressMatchKey("12 oak street, unit 4"),
      addressMatchKey("12 Oak St #4"),
      addressMatchKey("12 Oak St # 4"),
      addressMatchKey("12 Oak Street Suite 4"),
      addressMatchKey("12 Oak St", "Apt 4"),
      addressMatchKey("12 Oak St", "4"),
    ];
    expect(new Set(keys)).toEqual(new Set(["12 oak st #4"]));
  });

  it("keeps different units and different streets apart", () => {
    expect(addressMatchKey("12 Oak St #4")).not.toBe(addressMatchKey("12 Oak St #5"));
    expect(addressMatchKey("12 Oak St #4")).not.toBe(addressMatchKey("12 Oak St"));
    expect(addressMatchKey("12 Oak St")).not.toBe(addressMatchKey("12 Oak Ave"));
    expect(addressMatchKey("12 Oak St")).not.toBe(addressMatchKey("14 Oak St"));
  });

  it("prefers an explicit unit over one written in the street line", () => {
    expect(parseStreetAddress("12 Oak St Apt 4", "7")).toEqual({ street: "12 oak st", unit: "7" });
  });

  it("returns null for blank input", () => {
    expect(addressMatchKey("")).toBeNull();
    expect(addressMatchKey("   ")).toBeNull();
    expect(addressMatchKey(null)).toBeNull();
  });
});

describe("unitFromLabel", () => {
  it.each([
    ["Unit 2B", "2b"],
    ["Apt. 4", "4"],
    ["#12", "12"],
    ["12 Oak St, Apt 4", "4"],
    ["Home 14", null],
    ["11804 Cedar Lane", null],
  ])("reads %s", (label, unit) => {
    expect(unitFromLabel(label)).toBe(unit);
  });
});
