-- Inquiries from the public homepage forms: board overview, address check,
-- provider application and contact. Additive: one new table, read only by
-- administrators. An inquiry never creates an account, community or lead.

CREATE TABLE "WebsiteInquiry" (
  "id" TEXT PRIMARY KEY,
  "kind" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "contactName" TEXT,
  "communityName" TEXT,
  "addressLine1" TEXT,
  "city" TEXT,
  "postalCode" TEXT,
  "service" TEXT,
  "businessName" TEXT,
  "serviceArea" TEXT,
  "credentials" TEXT,
  "message" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "WebsiteInquiry_kind" CHECK ("kind" IN ('board', 'address', 'provider', 'contact'))
);
CREATE INDEX "WebsiteInquiry_createdAt_id_idx" ON "WebsiteInquiry"("createdAt", "id");
