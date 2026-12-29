/** Water readings a pool visit is completed with (#122). Stored in tenths, so there is no rounding. */
export type PoolReadings = { chlorinePpm: number; ph: number };

export const POOL_READING_LIMITS = { chlorinePpm: { min: 0, max: 20 }, ph: { min: 6, max: 9 } } as const;

/** Standard services whose visits need readings. */
export const needsPoolReadings = (serviceTemplateKey: string | null | undefined) => serviceTemplateKey === "pool_care";

export const toTenths = (value: number) => Math.round(value * 10);

export function readingInRange(key: keyof PoolReadings, value: number) {
  const { min, max } = POOL_READING_LIMITS[key];
  return Number.isFinite(value) && value >= min && value <= max && Math.abs(value * 10 - Math.round(value * 10)) < 1e-6;
}

/** What the provider typed, or null when a reading is missing or cannot be right. */
export function parsePoolReadings(input: { chlorinePpm: string; ph: string }): PoolReadings | null {
  const read = (text: string) => (/^\d+(\.\d)?$/.test(text.trim()) ? Number(text) : Number.NaN);
  const readings = { chlorinePpm: read(input.chlorinePpm), ph: read(input.ph) };
  return readingInRange("chlorinePpm", readings.chlorinePpm) && readingInRange("ph", readings.ph) ? readings : null;
}

export const POOL_READING_HELP = "Enter chlorine from 0 to 20 ppm and pH from 6 to 9, with at most one decimal.";
