-- Service launch status set by an administrator (#135). A service without a row keeps
-- the status in service-catalog.json. Additive only.
CREATE TABLE "ServiceCatalogStatus" (
  "serviceKey" TEXT PRIMARY KEY CHECK (length("serviceKey") BETWEEN 1 AND 64),
  "status" TEXT NOT NULL CHECK ("status" IN ('live', 'launching', 'coming_soon')),
  "updatedByUserId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TYPE "AdminAuditAction" ADD VALUE IF NOT EXISTS 'service_status_changed';
ALTER TYPE "AdminAuditTargetType" ADD VALUE IF NOT EXISTS 'catalog_service';
