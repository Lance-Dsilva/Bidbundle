-- Local date since which a monthly service has had fewer homes than its
-- minimum (#131). Additive: one nullable column.
ALTER TABLE "RecurringPlan" ADD COLUMN "belowMinimumSince" TEXT;
