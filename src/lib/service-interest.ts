import { z } from "zod";

import catalog from "@/content/marketing/service-catalog.json";
import { normalizeEmail } from "@/lib/validation/auth";

/**
 * "I'm interested" in a coming-soon service (#127). Services and their status
 * come from the public service catalog, so a service stops taking interest
 * the moment its status changes from `coming_soon`.
 */

export const SERVICE_STATUSES = ["coming_soon", "launching", "live"] as const;
export type ServiceStatus = (typeof SERVICE_STATUSES)[number];
export const SERVICE_STATUS_LABELS: Record<ServiceStatus, string> = catalog.statuses;
export type CatalogService = { key: string; name: string; status: ServiceStatus; cadence?: string; summary?: string };

/** Names and default statuses. On the server, read the current status with service-status.ts (#135). */
export const CATALOG_SERVICES = catalog.services as CatalogService[];

export type ServiceInterestService = { key: string; name: string; comingSoon: boolean };

export const catalogServiceName = (key: string) => CATALOG_SERVICES.find((service) => service.key === key)?.name ?? null;

export const MAX_SERVICE_INTEREST_BODY_BYTES = 4 * 1024;

export const NOT_COMING_SOON = "Choose a service that is coming soon.";
/** Only that the service exists; the routes check its current status. */
const catalogKey = z.string().refine((key) => catalogServiceName(key) !== null, NOT_COMING_SOON);

const text = (maximum: number, message: string) => z.string()
  .transform((value) => value.normalize("NFKC").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim())
  .pipe(z.string().min(1, message).max(maximum, `Keep this under ${maximum} characters.`));

export const residentServiceInterestSchema = z.object({ serviceKey: catalogKey }).strict();

export const visitorServiceInterestSchema = z.object({
  serviceKey: catalogKey,
  email: z.string().transform(normalizeEmail).pipe(z.string().max(254).email("Enter a valid email address.")),
  addressLine1: text(160, "Enter your street address."),
  postalCode: text(10, "Enter your ZIP code.").pipe(z.string().regex(/^\d{5}(-\d{4})?$/, "Enter a 5-digit ZIP code.")),
}).strict();

export type VisitorServiceInterestInput = z.infer<typeof visitorServiceInterestSchema>;

export const serviceLaunchNoticeSchema = z.object({ serviceKey: z.string().min(1).max(64), communityId: z.string().min(1).max(128), requestId: z.string().min(1).max(128) }).strict();

export type ServiceInterestSummaryRow = {
  serviceKey: string;
  serviceName: string;
  /** False once the service has launched; its interest can then be notified. */
  comingSoon: boolean;
  communityId: string | null;
  communityName: string | null;
  launchRequests?: Array<{ id: string; title: string }>;
  count: number;
  /** Interested people not yet sent the launch notice. */
  waitingCount: number;
  latestAt: string;
};
