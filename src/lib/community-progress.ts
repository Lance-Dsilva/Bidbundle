import { maximumWithPerChargeFees } from "@/lib/fee-on-top-amounts";
import type { FeeConfig } from "@/lib/resident-price";
import { priceLadderProgress, type PriceLadderTier } from "@/lib/price-ladder";

/**
 * Public sign-up progress for a community page (#129). Everything here is a
 * count or a price: no names, house numbers or unit labels leave the server.
 */

export type StreetCount = { street: string; homes: number };

export type ServiceProgress = {
  homesToStart: number | null;
  currentPerHomeCents: number | null;
  nextPerHomeCents: number | null;
  homesToNextTier: number | null;
  streets: StreetCount[];
};

const UNIT_SUFFIX = /(?:,|\s)\s*(?:unit|apt|apartment|suite|ste|#)\s*[\w-]+\s*$/i;
const HOUSE_NUMBER = /^\s*(?:\d+[a-z]?(?:[-/]\d*[a-z]?)?)\s+/i;
// Free-form suffixes may describe a dwelling rather than a street. Only publish
// a recognized street ending (optionally followed by a compass direction).
const STREET_ENDING = /\b(?:street|st|avenue|ave|road|rd|drive|dr|lane|ln|court|ct|circle|cir|way|boulevard|blvd|place|pl|terrace|ter|trail|trl|parkway|pkwy|ridge|loop|highway|hwy)(?:\.?)(?:\s+(?:n|s|e|w|ne|nw|se|sw|north|south|east|west))?$/i;

/** "11804 Cedar Lane, Unit 4" → "Cedar Lane". `null` when no street is left. */
export function streetNameOf(addressLine1: string | null | undefined): string | null {
  if (!addressLine1) return null;
  // Publish only a recognized numbered US street address. Ambiguous free-form
  // address fragments must never become public labels.
  const first = addressLine1.split(",")[0].trim();
  if (!HOUSE_NUMBER.test(first)) return null;
  const street = first.replace(UNIT_SUFFIX, "").replace(HOUSE_NUMBER, "").replace(/\s+/g, " ").trim();
  // Conservatively omit numbered streets too: a missing street is preferable
  // to publishing an apartment, fractional house number or building identifier.
  if (!street || /\d|#|\b(?:unit|apt|apartment|suite|ste|building|bldg|floor|po box|lot|space|trailer|room|cabin|rear|front)\b/i.test(street) || !/^[a-z .'-]+$/i.test(street) || !STREET_ENDING.test(street)) return null;
  return street;
}

/** Joined homes per street, busiest first. Homes without a street address are not listed. */
export function countByStreet(addresses: ReadonlyArray<string | null | undefined>): StreetCount[] {
  const counts = new Map<string, StreetCount>();
  for (const address of addresses) {
    const street = streetNameOf(address);
    if (!street) continue;
    const key = street.toLowerCase();
    const entry = counts.get(key) ?? { street, homes: 0 };
    entry.homes += 1;
    counts.set(key, entry);
  }
  return [...counts.values()].sort((a, b) => b.homes - a.homes || a.street.localeCompare(b.street));
}

export function serviceProgress(input: {
  joinedHomes: number;
  minimumHomes: number | null;
  tiers: PriceLadderTier[] | null;
  streets: StreetCount[];
  pricing?: { totalOccurrences: number; fees: FeeConfig };
}): ServiceProgress {
  let currentPerHomeCents: number | null = null;
  let nextPerHomeCents: number | null = null;
  let homesToNextTier: number | null = null;
  if (input.tiers?.length && input.pricing && Number.isSafeInteger(input.pricing.totalOccurrences) && input.pricing.totalOccurrences > 0) {
    try {
      const progress = priceLadderProgress(input.tiers, input.joinedHomes);
      currentPerHomeCents = maximumWithPerChargeFees(progress.current.perHomeCents, input.pricing.totalOccurrences, input.pricing.fees);
      nextPerHomeCents = progress.next ? maximumWithPerChargeFees(progress.next.perHomeCents, input.pricing.totalOccurrences, input.pricing.fees) : null;
      homesToNextTier = progress.homesToNext;
    } catch {
      currentPerHomeCents = null;
      nextPerHomeCents = null;
      homesToNextTier = null;
    }
  }
  return {
    homesToStart: input.minimumHomes ? Math.max(0, input.minimumHomes - input.joinedHomes) : null,
    currentPerHomeCents,
    nextPerHomeCents,
    homesToNextTier,
    streets: input.streets,
  };
}
