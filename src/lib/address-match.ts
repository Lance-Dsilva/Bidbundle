/**
 * Formatting-tolerant street address keys, so the same home typed as
 * "12 Oak Street, Apt 4" and "12 oak st #4" is recognised as one address.
 *
 * Pure and dependency-free: it compares what people typed, it does not
 * geocode or validate that an address exists.
 */

const STREET_WORDS: Record<string, string> = {
  alley: "aly",
  avenue: "ave",
  av: "ave",
  boulevard: "blvd",
  circle: "cir",
  court: "ct",
  cove: "cv",
  crossing: "xing",
  drive: "dr",
  expressway: "expy",
  freeway: "fwy",
  highway: "hwy",
  lane: "ln",
  loop: "loop",
  parkway: "pkwy",
  place: "pl",
  plaza: "plz",
  point: "pt",
  road: "rd",
  route: "rte",
  square: "sq",
  street: "st",
  terrace: "ter",
  trail: "trl",
  way: "way",
  north: "n",
  south: "s",
  east: "e",
  west: "w",
  northeast: "ne",
  northwest: "nw",
  southeast: "se",
  southwest: "sw",
};

const UNIT_WORDS = new Set(["#", "apt", "apartment", "unit", "suite", "ste", "lot", "space", "spc"]);

function tokens(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/#/g, " # ")
    .replace(/[.,;:'"()]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function normalizeUnit(unitTokens: string[]): string | null {
  const parts = unitTokens.filter((token) => !UNIT_WORDS.has(token));
  const unit = parts.join("").replace(/^-+|-+$/g, "");
  return unit || null;
}

export type AddressParts = { street: string; unit: string | null };

/**
 * Splits a street line into a normalized street and unit. A separate `unit`
 * value (e.g. a CSV column) wins over a unit written inside the street line.
 */
export function parseStreetAddress(addressLine: string, unit?: string | null): AddressParts {
  const all = tokens(addressLine);
  // Index 0 is the house number; a unit word there ("Unit 4, 12 Oak St") is not
  // a format we can split reliably, so it stays part of the street.
  const unitIndex = all.findIndex((token, index) => index > 0 && UNIT_WORDS.has(token));
  const streetTokens = unitIndex === -1 ? all : all.slice(0, unitIndex);
  const inlineUnit = unitIndex === -1 ? null : normalizeUnit(all.slice(unitIndex));
  const explicitUnit = unit ? normalizeUnit(tokens(unit)) : null;
  return {
    street: streetTokens.map((token) => STREET_WORDS[token] ?? token).join(" "),
    unit: explicitUnit ?? inlineUnit,
  };
}

/** Comparison key: equal keys mean the same home. Empty input gives `null`. */
export function addressMatchKey(addressLine: string | null | undefined, unit?: string | null): string | null {
  if (!addressLine?.trim()) return null;
  const { street, unit: parsedUnit } = parseStreetAddress(addressLine, unit);
  if (!street) return null;
  return parsedUnit ? `${street} #${parsedUnit}` : street;
}

const UNIT_ONLY_LABEL = /^(?:apt|apartment|unit|suite|ste|#)\s*\.?\s*#?\s*([a-z0-9-]+)$/i;

/**
 * The unit a home's display label names: "Unit 2B" and "12 Oak St, Apt 2B" both
 * give "2b"; "Home 14" gives `null`.
 */
export function unitFromLabel(label: string): string | null {
  const unitOnly = UNIT_ONLY_LABEL.exec(label.trim());
  if (unitOnly) return normalizeUnit(tokens(unitOnly[1]));
  return parseStreetAddress(label).unit;
}
