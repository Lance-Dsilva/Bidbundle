import { z } from "zod";

export type HomeResidency = "own" | "rent";

/**
 * What a renter confirms before joining a service (#144). Draft wording, not yet
 * approved by the attorney. Change it here only: each answer stores the exact
 * text the renter accepted, so an edit never alters an earlier confirmation.
 */
export const RENTER_CONFIRMATION = "My lease or my landlord allows me to order services for this home and to let the provider in.";

/** The page sends back the text it showed, so an outdated page cannot confirm new wording. */
export const homeResidencySchema = z.discriminatedUnion("residency", [
  z.strictObject({ residency: z.literal("own") }),
  z.strictObject({ residency: z.literal("rent"), confirmation: z.string().min(1).max(500) }),
]);
export type HomeResidencyInput = z.infer<typeof homeResidencySchema>;
