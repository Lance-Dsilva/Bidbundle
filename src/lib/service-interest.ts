import { z } from "zod";

import catalog from "@/content/marketing/service-catalog.json";
import { normalizeEmail } from "@/lib/validation/auth";

/**
 * "I'm interested" in a coming-soon service (#127). Services and their status
 * come from the public service catalog, so a service stops taking interest
 * the moment its status changes from `coming_soon`.
 */

type CatalogService = { key: string; name: string; status: string };

const SERVICES = catalog.services as CatalogService[];

export type ServiceInterestService = { key: string; name: string; comingSoon: boolean };

export function catalogService(key: string): ServiceInterestService | null {
  const service = SERVICES.find((candidate) => candidate.key === key);
  return service ? { key: service.key, name: service.name, comingSoon: service.status === "coming_soon" } : null;
}

export const COMING_SOON_SERVICES: ServiceInterestService[] = SERVICES
  .filter((service) => service.status === "coming_soon")
  .map((service) => ({ key: service.key, name: service.name, comingSoon: true }));

export const MAX_SERVICE_INTEREST_BODY_BYTES = 4 * 1024;

const comingSoonKey = z.string().refine(
  (key) => catalogService(key)?.comingSoon === true,
  "Choose a service that is coming soon.",
);

const text = (maximum: number, message: string) => z.string()
  .transform((value) => value.normalize("NFKC").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim())
  .pipe(z.string().min(1, message).max(maximum, `Keep this under ${maximum} characters.`));

export const residentServiceInterestSchema = z.object({ serviceKey: comingSoonKey }).strict();

export const visitorServiceInterestSchema = z.object({
  serviceKey: comingSoonKey,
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
