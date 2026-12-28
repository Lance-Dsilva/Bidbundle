import "server-only";

import { randomUUID } from "node:crypto";

import { db } from "@/lib/server/db";
import { buildPreferenceAwareNotificationOps } from "@/lib/server/notifications";
import {
  WEBSITE_INQUIRY_LABELS,
  type WebsiteInquiryInput,
  type WebsiteInquiryList,
  type WebsiteInquiryListQuery,
} from "@/lib/validation/website-inquiry";

function inquiryFields(input: WebsiteInquiryInput) {
  switch (input.kind) {
    case "board":
      return { contactName: input.name, communityName: input.hoa, city: input.city, postalCode: input.zip };
    case "address":
      return { addressLine1: input.street, city: input.city, postalCode: input.zip, communityName: input.hoa, service: input.service };
    case "provider":
      return { businessName: input.business, contactName: input.name, serviceArea: input.area, service: input.service, credentials: input.credentials };
    case "contact":
      return { message: input.message };
  }
}

/**
 * Saves a homepage inquiry and tells every active administrator, in one
 * transaction. The notice names only the kind of inquiry: outbox payloads must
 * never hold a visitor's address or message, so staff read those in the portal.
 */
export async function submitWebsiteInquiry(input: WebsiteInquiryInput): Promise<void> {
  const id = randomUUID();
  const admins = await db.user.findMany({
    where: { role: "admin", adminAccess: { status: "active" } },
    select: { id: true, email: true },
  });
  const notices = await buildPreferenceAwareNotificationOps(admins.map((admin) => ({
    userId: admin.id,
    email: admin.email,
    emailPolicy: "required" as const,
    kind: "account" as const,
    title: `New website inquiry: ${WEBSITE_INQUIRY_LABELS[input.kind]}`,
    body: "Someone sent a form on the Bundleen homepage. Open Website inquiries to read it and reply.",
    linkPath: "/app/admin/website-inquiries",
    dedupeKey: `website-inquiry:${id}:${admin.id}`,
  })));
  await db.$transaction([
    db.websiteInquiry.create({ data: { id, kind: input.kind, email: input.email, ...inquiryFields(input) } }),
    ...notices,
  ]);
}

/** Route callers must pass the verified administrator gate first. */
export async function listWebsiteInquiries(query: WebsiteInquiryListQuery): Promise<WebsiteInquiryList> {
  const [items, total] = await Promise.all([
    db.websiteInquiry.findMany({
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    }),
    db.websiteInquiry.count(),
  ]);
  return {
    // The database and the form schema constrain these to the listed values.
    items: items.map((item) => ({ ...item, createdAt: item.createdAt.toISOString() })) as WebsiteInquiryList["items"],
    total,
    page: query.page,
    pageSize: query.pageSize,
  };
}
