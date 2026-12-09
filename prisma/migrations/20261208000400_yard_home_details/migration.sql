-- #128: gardener yard details (lawn size, bushes and hedges, beds to weed) join the
-- shared home details. Widens the allowed list to match HOME_DETAILS in
-- src/lib/service-templates/schema.ts (tests/home-details-migration.test.ts keeps
-- the two in step). Existing rows all stay valid: nothing is removed.

ALTER TABLE "CommunityUnitHomeDetail" DROP CONSTRAINT "CommunityUnitHomeDetail_known_detail";
ALTER TABLE "CommunityUnitHomeDetail" ADD CONSTRAINT "CommunityUnitHomeDetail_known_detail" CHECK (("detailKey", "answerKey") IN (
    ('pool_size', 'standard'), ('pool_size', 'large'),
    ('spa', 'no'), ('spa', 'yes'),
    ('lot_size', 'under_8000_sqft'), ('lot_size', 'over_8000_sqft'),
    ('stories', 'one'), ('stories', 'two'),
    ('lawn_size', 'none'), ('lawn_size', 'small'),
    ('lawn_size', 'medium'), ('lawn_size', 'large'),
    ('shrubs', 'none'), ('shrubs', 'up_to_5'),
    ('shrubs', 'from_6_to_10'), ('shrubs', 'from_11_to_20'),
    ('shrubs', 'over_20'), ('weed_beds', 'none'),
    ('weed_beds', 'front'), ('weed_beds', 'back'),
    ('weed_beds', 'front_and_back')));
