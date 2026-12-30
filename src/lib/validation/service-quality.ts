import { z } from "zod";
import { normalizeTicketText } from "./support";

const text = z.string().transform(normalizeTicketText).pipe(z.string().min(10).max(4000));
export const serviceQualityReportSchema = z.object({
  /** One of the service template's own problems (#132); other services use `reason`. */
  complaint: z.string().trim().min(1).max(200).optional(),
  reason: z.enum(["incomplete", "not_as_described", "damage", "other"]).optional(),
  description: text,
}).strict().refine((input) => Boolean(input.complaint) !== Boolean(input.reason), { path: ["complaint"], message: "Choose what went wrong." });
export const serviceQualityResponseSchema = z.object({ response: text }).strict();
export const providerFixSchema = z.object({ fixDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }).strict();
export const serviceQualityResolutionSchema = z.object({
  action: z.enum(["request_redo", "request_refund", "decline"]),
  note: text,
}).strict();

/** Residents have 72 hours after completion to report a problem (owner decision, 2026-12-28). */
export const QUALITY_REPORT_WINDOW_MS = 72 * 60 * 60 * 1000;

/** The provider then has 48 hours to fix the visit, or it is not charged (#132). */
export const PROBLEM_FIX_WINDOW_MS = 48 * 60 * 60 * 1000;

/** Reports that still hold the visit's bill and the provider's payout. */
export const OPEN_PROBLEM_STATES = ["reported", "redo_pending", "refund_pending"];

export function withinQualityReportWindow(completedAt: Date | null, now: Date): boolean {
  if (!completedAt) return false;
  const elapsed = now.getTime() - completedAt.getTime();
  return Number.isFinite(elapsed) && elapsed >= 0 && elapsed <= QUALITY_REPORT_WINDOW_MS;
}
