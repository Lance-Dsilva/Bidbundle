import { z } from "zod";

/**
 * Instant prices by address (#117): a public lookup, no account. The address
 * is used to find the community and is never stored by the lookup.
 */

export const MAX_INSTANT_PRICE_BODY_BYTES = 2 * 1024;

const text = (maximum: number, message: string) => z.string()
  .transform((value) => value.normalize("NFKC").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim())
  .pipe(z.string().min(1, message).max(maximum, `Keep this under ${maximum} characters.`));

export const instantPriceLookupSchema = z.object({
  addressLine1: text(160, "Enter your street address."),
  unit: z.union([z.literal(""), text(40, "Enter a unit.")]).nullable().optional()
    .transform((value) => value || null),
  postalCode: text(10, "Enter your ZIP code.").pipe(z.string().regex(/^\d{5}(-\d{4})?$/, "Enter a 5-digit ZIP code.")),
}).strict();

export type InstantPriceLookup = z.infer<typeof instantPriceLookupSchema>;

export type InstantPriceTier = { label: string; minHomes: number; maxHomes: number | null; totalCents: number };

/** A service with an awarded provider rate card in the community. All amounts are all-in, integer cents. */
export type PricedService = {
  status: "priced";
  serviceKey: string;
  name: string;
  priceUnit: "per_home_per_month" | "per_home_per_visit";
  cadenceLabel: string;
  /** What the price is for, e.g. "Pool size: Standard". */
  basePriceFor: string[];
  /** Current price for a standard home if one more home joins. */
  fromCents: number;
  tiers: InstantPriceTier[];
  homesJoined: number;
  /** Homes still needed for the next, lower tier price; null at the lowest price. */
  homesToNextTier: number | null;
  nextTierCents: number | null;
};

/** No provider has been chosen for the service in this community yet. */
export type UnpricedService = {
  status: "coming_soon";
  serviceKey: string;
  name: string;
  /** Catalog coming-soon services take "I'm interested" sign-ups (#127). */
  takesInterest: boolean;
};

export type InstantPriceService = PricedService | UnpricedService;

export type InstantPriceResult =
  | { status: "matched"; communityName: string; services: InstantPriceService[] }
  | { status: "outside" };
