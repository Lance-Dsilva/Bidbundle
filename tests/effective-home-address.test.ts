import { describe, expect, it } from "vitest";
import { effectiveHomeAddress, matchesHomeAddress, zip5 } from "@/lib/server/effective-home-address";

const home = { label: "Unit 4", addressLine1: null, postalCode: null,
  community: { type: "hoa", hoaProfile: { addressLine1: "12 Oak Street", postalCode: "92618" } } };

describe("effective home addresses", () => {
  it("inherits an HOA street and postal code, preserving the unit identity", () => {
    expect(effectiveHomeAddress(home)).toEqual({ key: "12 oak st #4", postalCode: "92618" });
  });
  it("never borrows an HOA profile for a neighborhood", () => {
    expect(effectiveHomeAddress({...home, community:{...home.community,type:"neighborhood"}})).toEqual({key:null,postalCode:null});
  });
  it.each([["92618", "92618-1234"], ["92618-1234", "92618"]])("matches stored %s with submitted %s", (stored, submitted) => {
    expect(matchesHomeAddress({...home,postalCode:stored},"12 oak st #4",submitted)).toBe(true);
  });
  it("does not discard an explicit distinct street or conflicting postal code", () => {
    expect(matchesHomeAddress({...home,addressLine1:"14 Oak St"},"12 oak st #4","92618")).toBe(false);
    expect(matchesHomeAddress({...home,postalCode:"92619"},"12 oak st #4","92618",true)).toBe(false);
  });
  it("accepts missing postal metadata only for an already scoped address list", () => {
    const standalone = {...home,addressLine1:"12 Oak St",community:{type:"neighborhood",hoaProfile:null}};
    expect(matchesHomeAddress(standalone,"12 oak st #4","92618")).toBe(false);
    expect(matchesHomeAddress(standalone,"12 oak st #4","92618",true)).toBe(true);
  });
  it.each([null,"9261","92618-other","926180"])('rejects invalid postal code %s',postal => expect(zip5(postal)).toBeNull());
});
