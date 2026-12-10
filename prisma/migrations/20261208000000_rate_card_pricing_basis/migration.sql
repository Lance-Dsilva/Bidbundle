-- #122: rate-card bids on service-template requests. Kept in its own migration
-- because PostgreSQL cannot use a new enum value in the transaction that adds it.
ALTER TYPE "BidPricingBasis" ADD VALUE IF NOT EXISTS 'rate_card';
