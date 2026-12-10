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

/** "11804 Cedar Lane, Unit 4" → "Cedar Lane". `null` when no street is left. */
export function streetNameOf(addressLine1: string | null | undefined): string | null {
  if (!addressLine1) return null;
  const street = addressLine1.split(",")[0].replace(UNIT_SUFFIX, "").replace(HOUSE_NUMBER, "").replace(/\s+/g, " ").trim();
  if (!street || /\d{3,}/.test(street) || !/[a-z]/i.test(street)) return null;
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
}): ServiceProgress {
  let currentPerHomeCents: number | null = null;
  let nextPerHomeCents: number | null = null;
  let homesToNextTier: number | null = null;
  if (input.tiers?.length) {
    try {
      const progress = priceLadderProgress(input.tiers, input.joinedHomes);
      currentPerHomeCents = progress.current.perHomeCents;
      nextPerHomeCents = progress.next?.perHomeCents ?? null;
      homesToNextTier = progress.homesToNext;
    } catch { /* A malformed ladder shows no price rather than a guessed one. */ }
  }
  return {
    homesToStart: input.minimumHomes ? Math.max(0, input.minimumHomes - input.joinedHomes) : null,
    currentPerHomeCents,
    nextPerHomeCents,
    homesToNextTier,
    streets: input.streets,
  };
}
