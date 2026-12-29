-- Chlorine and pH readings of a completed pool visit (#122), in tenths.
-- Additive: two nullable columns and one range check.
ALTER TABLE "ServiceVisit" ADD COLUMN "chlorineTenthsPpm" INTEGER, ADD COLUMN "phTenths" INTEGER;
ALTER TABLE "ServiceVisit" ADD CONSTRAINT "ServiceVisit_pool_readings" CHECK (
 ("chlorineTenthsPpm" IS NULL AND "phTenths" IS NULL) OR
 COALESCE("status"='completed' AND "chlorineTenthsPpm" BETWEEN 0 AND 200 AND "phTenths" BETWEEN 60 AND 90,false)
);
