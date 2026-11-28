ALTER TABLE "ProductAnalyticsConsent"
  ADD COLUMN "epoch" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  ADD COLUMN "grantedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Historical events have no proven grant association. Preserve delivered
-- dedupe records, while the worker suppresses any queued legacy rows.
ALTER TABLE "ProductAnalyticsEvent"
  ADD COLUMN "consentEpoch" TEXT NOT NULL DEFAULT 'legacy-unattributed';
ALTER TABLE "ProductAnalyticsEvent" ALTER COLUMN "consentEpoch" DROP DEFAULT;
