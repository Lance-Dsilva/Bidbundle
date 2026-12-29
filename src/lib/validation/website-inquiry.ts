import { z } from "zod";

import { normalizeEmail } from "@/lib/validation/auth";

/** Forms on the public homepage (`public/bundleen-home/assets/requests.js`). */
export const WEBSITE_INQUIRY_KINDS = ["board", "address", "provider", "contact"] as const;
export type WebsiteInquiryKind = (typeof WEBSITE_INQUIRY_KINDS)[number];

export const WEBSITE_INQUIRY_LABELS: Record<WebsiteInquiryKind, string> = {
  board: "Board overview request",
  address: "Address check",
  provider: "Provider application",
  contact: "Contact message",
};
export const WEBSITE_INQUIRY_SERVICE_LABELS = {
  pool: "Weekly pool care",
  garden: "Gardening every two weeks",
  both: "Pool care and gardening",
} as const;
export const WEBSITE_INQUIRY_CREDENTIAL_LABELS = {
  ready: "Says licensed and insured",
  pending: "Still obtaining credentials",
} as const;

/** Room for a 2,000-character message in any script, plus JSON escaping. */
export const MAX_WEBSITE_INQUIRY_BODY_BYTES = 16 * 1024;

const line = (maximum: number) => z.string()
  .transform((value) => value.normalize("NFKC").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim())
  .pipe(z.string().min(1, "This field is required.").max(maximum, `Keep this under ${maximum} characters.`));
const email = z.string().transform(normalizeEmail).pipe(z.string().max(254).email("Enter a valid email address."));
const zip = z.string().trim().regex(/^\d{5}$/, "Enter a 5-digit ZIP code.");
const service = z.enum(["pool", "garden", "both"], { message: "Choose a service." });

/** Field names match the form inputs. Unknown fields are refused. */
export const websiteInquirySchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("board"), name: line(100), hoa: line(120), city: line(80), zip, email }).strict(),
  z.object({ kind: z.literal("address"), street: line(160), city: line(80), zip, hoa: line(120), service, email }).strict(),
  z.object({
    kind: z.literal("provider"), business: line(130), name: line(100), email, area: line(200), service,
    credentials: z.enum(["ready", "pending"], { message: "Select your license and insurance status." }),
  }).strict(),
  z.object({
    kind: z.literal("contact"),
    email,
    // Line breaks are kept; other control characters are not.
    message: z.string()
      .transform((value) => value.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").trim())
      .pipe(z.string().min(1, "Enter a message.").max(2_000, "Keep this under 2,000 characters.")),
  }).strict(),
]);
export type WebsiteInquiryInput = z.infer<typeof websiteInquirySchema>;

export const websiteInquiryListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
}).strict();
export type WebsiteInquiryListQuery = z.infer<typeof websiteInquiryListQuerySchema>;

export const websiteInquiryListSchema = z.object({
  items: z.array(z.object({
    id: z.string(),
    kind: z.enum(WEBSITE_INQUIRY_KINDS),
    email: z.string(),
    contactName: z.string().nullable(),
    communityName: z.string().nullable(),
    addressLine1: z.string().nullable(),
    city: z.string().nullable(),
    postalCode: z.string().nullable(),
    service: z.enum(["pool", "garden", "both"]).nullable(),
    businessName: z.string().nullable(),
    serviceArea: z.string().nullable(),
    credentials: z.enum(["ready", "pending"]).nullable(),
    message: z.string().nullable(),
    createdAt: z.string().datetime(),
  }).strict()),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  pageSize: z.number().int().min(1).max(50),
}).strict();
export type WebsiteInquiryList = z.infer<typeof websiteInquiryListSchema>;
