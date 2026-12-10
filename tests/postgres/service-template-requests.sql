-- Disposable local PostgreSQL only (never a shared database). Apply every migration to a fresh
-- database, then run: psql -d <fresh-db> -f tests/postgres/service-template-requests.sql
-- Every line printed must start with PASS. Exercises the #122 rules with minimal rows.
\set ON_ERROR_STOP 0
SET client_min_messages = notice;
-- Provider credential evidence (licence and insurance uploads) is covered by its own suite.

ALTER TABLE "ServiceBid" DISABLE TRIGGER "zz_ServiceBid_credential_award_guard";
INSERT INTO "User"("id","clerkUserId","email","fullName","role","isVerified","updatedAt") VALUES
 ('mgr','c_mgr','mgr@x.invalid','Manager','hoa_staff',true,now()),('prov','c_prov','prov@x.invalid','Provider','provider',true,now());
INSERT INTO "ProviderProfile"("id","userId","accountStatus","updatedAt") VALUES ('pp','prov','active',now());
INSERT INTO "Community"("id","name","type","status","updatedAt") VALUES ('hoa','Test HOA','hoa','active',now());
INSERT INTO "HoaProfile"("id","communityId","legalName","addressLine1","locality","region","postalCode","totalHomes","updatedAt") VALUES ('hp','hoa','Test HOA','1 Main','Irvine','CA','92618',50,now());
INSERT INTO "CommunityStaffAssignment"("id","communityId","userId","role") VALUES ('sa','hoa','mgr','hoa_manager');

CREATE OR REPLACE FUNCTION expect_ok(label TEXT, stmt TEXT) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN EXECUTE stmt; SET CONSTRAINTS ALL IMMEDIATE; SET CONSTRAINTS ALL DEFERRED; RAISE NOTICE 'PASS ok: %', label;
EXCEPTION WHEN others THEN RAISE NOTICE 'FAIL expected ok: % -> %', label, SQLERRM; END $$;
CREATE OR REPLACE FUNCTION expect_err(label TEXT, stmt TEXT, pattern TEXT) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN EXECUTE stmt; SET CONSTRAINTS ALL IMMEDIATE; RAISE NOTICE 'FAIL expected error: %', label;
EXCEPTION WHEN others THEN
  IF SQLERRM ILIKE '%'||pattern||'%' THEN RAISE NOTICE 'PASS rejected: % (%)', label, SQLERRM;
  ELSE RAISE NOTICE 'FAIL wrong error: % -> %', label, SQLERRM; END IF;
END $$;

\set snap '{"version":1,"serviceKey":"pool_care","category":"pool_care","displayName":"Weekly pool care"}'
\set hash '''aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'''
\set card '{"serviceKey":"pool_care","tierCents":{"3_5":17000,"6_9":15500,"10_19":13500,"20_plus":11500},"adjustmentCents":{"pool_size":{"large":2500},"spa":{"yes":1500}}}'

-- Requests
SELECT expect_ok('template request (draft)', format($q$INSERT INTO "HoaServiceRequest"("id","communityId","createdByUserId","title","category","description","kind","status","serviceTemplateKey","serviceTemplateSnapshot","serviceTemplateHash","updatedAt")
  VALUES ('rq','hoa','mgr','Pool','pool_care','d','optional_group','draft','pool_care',%L,%s,now())$q$, :'snap', :'hash'));
SELECT expect_err('template key without snapshot', $q$INSERT INTO "HoaServiceRequest"("id","communityId","createdByUserId","title","category","description","kind","serviceTemplateKey","updatedAt") VALUES ('rq2','hoa','mgr','P','pool_care','d','optional_group','pool_care',now())$q$, 'service_template_shape');
SELECT expect_err('template category mismatch', format($q$INSERT INTO "HoaServiceRequest"("id","communityId","createdByUserId","title","category","description","kind","serviceTemplateKey","serviceTemplateSnapshot","serviceTemplateHash","updatedAt") VALUES ('rq3','hoa','mgr','P','lawn','d','optional_group','pool_care',%L,%s,now())$q$, :'snap', :'hash'), 'service_template_shape');
SELECT expect_err('template on compulsory request', format($q$INSERT INTO "HoaServiceRequest"("id","communityId","createdByUserId","title","category","description","kind","recurrenceLabel","serviceTemplateKey","serviceTemplateSnapshot","serviceTemplateHash","updatedAt") VALUES ('rq4','hoa','mgr','P','pool_care','d','compulsory_recurring','Weekly','pool_care',%L,%s,now())$q$, :'snap', :'hash'), 'service_template_shape');
SELECT expect_err('template request collecting interest', $q$UPDATE "HoaServiceRequest" SET "status"='collecting_interest' WHERE "id"='rq'$q$, 'service_template_shape');
SELECT expect_err('template changed after creation', $q$UPDATE "HoaServiceRequest" SET "serviceTemplateHash"=repeat('b',64) WHERE "id"='rq'$q$, 'fixed when the request is created');
SELECT expect_err('no price ladder on a template request', $q$INSERT INTO "PriceLadderCommitment"("id","requestId","providerUserId","actorUserId","scope","guaranteedPerHomeCents") VALUES ('pl','rq','prov','mgr','s',1000)$q$, 'not a price ladder');
SELECT expect_ok('publish straight to open_for_bids', $q$UPDATE "HoaServiceRequest" SET "status"='open_for_bids',"participantsLockedAt"=now(),"biddingClosesAt"=now()+interval '7 days' WHERE "id"='rq'$q$);

-- Bids
SELECT expect_err('total bid on a template request', $q$INSERT INTO "ServiceBid"("id","requestId","providerUserId","amountCents","pricingBasis","scope","status","updatedAt") VALUES ('bt','rq','prov',1000,'total','s','submitted',now())$q$, 'rate-card bids only');
SELECT expect_err('rate-card bid without its card', $q$INSERT INTO "ServiceBid"("id","requestId","providerUserId","amountCents","pricingBasis","perHomeCents","scope","status","updatedAt") VALUES ('b0','rq','prov',17000,'rate_card',17000,'s','submitted',now())$q$, 'needs its rate card');
SELECT expect_ok('rate-card bid with its card', format($q$
  INSERT INTO "ServiceBid"("id","requestId","providerUserId","amountCents","pricingBasis","perHomeCents","scope","status","updatedAt") VALUES ('b1','rq','prov',17000,'rate_card',17000,'s','submitted',now());
  INSERT INTO "ServiceBidRateCard"("id","bidId","bidVersion","serviceKey","templateHash","rateCard") VALUES ('c1','b1',1,'pool_care',%s,%L)$q$, :'hash', :'card'));
SELECT expect_err('card for a stale version', format($q$INSERT INTO "ServiceBidRateCard"("id","bidId","bidVersion","serviceKey","templateHash","rateCard") VALUES ('c0','b1',2,'pool_care',%s,%L)$q$, :'hash', :'card'), 'exact current bid');
SELECT expect_err('card with rising tier prices', format($q$UPDATE "ServiceBid" SET "version"=2 WHERE "id"='b1'; INSERT INTO "ServiceBidRateCard"("id","bidId","bidVersion","serviceKey","templateHash","rateCard") VALUES ('c9','b1',2,'pool_care',%s,%L)$q$, :'hash', replace(:'card','"10_19":13500','"10_19":16000')), 'exact current bid');
SELECT expect_err('card whose first tier differs from the bid', format($q$UPDATE "ServiceBid" SET "version"=2 WHERE "id"='b1'; INSERT INTO "ServiceBidRateCard"("id","bidId","bidVersion","serviceKey","templateHash","rateCard") VALUES ('c8','b1',2,'pool_care',%s,%L)$q$, :'hash', replace(:'card','"3_5":17000','"3_5":16999')), 'exact current bid');
SELECT expect_err('card for another template version', $q$UPDATE "ServiceBid" SET "version"=2 WHERE "id"='b1'; INSERT INTO "ServiceBidRateCard"("id","bidId","bidVersion","serviceKey","templateHash","rateCard") SELECT 'c7','b1',2,'pool_care',repeat('c',64),"rateCard" FROM "ServiceBidRateCard" WHERE "id"='c1'$q$, 'exact current bid');
SELECT expect_err('revised bid without a new card', $q$UPDATE "ServiceBid" SET "version"=2 WHERE "id"='b1'$q$, 'needs its rate card');
SELECT expect_err('rate cards are append only', $q$UPDATE "ServiceBidRateCard" SET "serviceKey"='x' WHERE "id"='c1'$q$, 'append only');

-- Other requests keep their rules
INSERT INTO "HoaServiceRequest"("id","communityId","createdByUserId","title","category","description","kind","status","participantsLockedAt","biddingClosesAt","updatedAt") VALUES ('rv','hoa','mgr','Plain','pool_care','d','optional_group','open_for_bids',now(),now()+interval '7 days',now());
SELECT expect_err('rate-card bid on a normal request', $q$INSERT INTO "ServiceBid"("id","requestId","providerUserId","amountCents","pricingBasis","perHomeCents","scope","status","updatedAt") VALUES ('bv','rv','prov',1,'rate_card',1,'s','submitted',now())$q$, 'require a service-template request');
SELECT expect_ok('whole-job bid on a normal request', $q$INSERT INTO "ServiceBid"("id","requestId","providerUserId","amountCents","pricingBasis","scope","status","updatedAt") VALUES ('bw','rv','prov',50000,'total','s','submitted',now())$q$);
SELECT expect_ok('per-home bid still submits on a normal request', $q$INSERT INTO "User"("id","clerkUserId","email","fullName","role","isVerified","updatedAt") VALUES ('prov2','c2','p2@x.invalid','P2','provider',true,now()); INSERT INTO "ProviderProfile"("id","userId","accountStatus","updatedAt") VALUES ('pp2','prov2','active',now()); INSERT INTO "ServiceBid"("id","requestId","providerUserId","amountCents","pricingBasis","perHomeCents","scope","status","updatedAt") VALUES ('bh','rv','prov2',1000,'per_home',100,'s','submitted',now())$q$);
UPDATE "HoaServiceRequest" SET "status"='awarded' WHERE "id"='rv';
SELECT expect_err('per-home bid still cannot be accepted', $q$UPDATE "ServiceBid" SET "status"='accepted' WHERE "id"='bh'$q$, 'whole job total');
SELECT expect_ok('whole-job bid still accepted', $q$UPDATE "ServiceBid" SET "status"='accepted' WHERE "id"='bw'$q$);

-- Award on the template request
UPDATE "HoaServiceRequest" SET "status"='awarded' WHERE "id"='rq';
SELECT expect_ok('accept the rate-card bid', $q$UPDATE "ServiceBid" SET "status"='accepted' WHERE "id"='b1'$q$);
SELECT expect_err('award without the frozen card', $q$INSERT INTO "ServiceAgreement"("id","requestId","bidId","communityId","providerUserId","amountCents","pricingBasis","perHomeCents","scope","lockedHomeCount","updatedAt") VALUES ('a0','rq','b1','hoa','prov',17000,'rate_card',17000,'s',0,now())$q$, 'needs its frozen rate card');
SELECT expect_err('frozen card that differs from the bid', format($q$INSERT INTO "ServiceAgreement"("id","requestId","bidId","communityId","providerUserId","amountCents","pricingBasis","perHomeCents","scope","lockedHomeCount","updatedAt") VALUES ('a1','rq','b1','hoa','prov',17000,'rate_card',17000,'s',0,now());
  INSERT INTO "ServiceAgreementRateCard"("agreementId","bidId","bidVersion","serviceKey","templateHash","templateSnapshot","rateCard") VALUES ('a1','b1',1,'pool_care',%s,%L,%L)$q$, :'hash', :'snap', replace(:'card','"large":2500','"large":1')), 'must match the accepted bid');
SELECT expect_ok('award with the frozen card', format($q$INSERT INTO "ServiceAgreement"("id","requestId","bidId","communityId","providerUserId","amountCents","pricingBasis","perHomeCents","scope","lockedHomeCount","updatedAt") VALUES ('a2','rq','b1','hoa','prov',17000,'rate_card',17000,'s',0,now());
  INSERT INTO "ServiceAgreementRateCard"("agreementId","bidId","bidVersion","serviceKey","templateHash","templateSnapshot","rateCard") SELECT 'a2','b1',1,'pool_care',%s,%L::jsonb,"rateCard" FROM "ServiceBidRateCard" WHERE "id"='c1'$q$, :'hash', :'snap'));
SELECT expect_err('frozen card cannot change', $q$UPDATE "ServiceAgreementRateCard" SET "serviceKey"='x' WHERE "agreementId"='a2'$q$, 'cannot change');
-- A rate-card agreement on a normal request is stopped by the existing consistent-award guard
-- (here bid bw belongs to another request) before the deferred template check runs. A rate-card
-- agreement always needs an accepted rate-card bid, which only a template request can have.
SELECT expect_err('rate-card award on a normal request', $q$INSERT INTO "HoaServiceRequest"("id","communityId","createdByUserId","title","category","description","kind","status","updatedAt") VALUES ('rz','hoa','mgr','Z','pool_care','d','optional_group','awarded',now()); INSERT INTO "ServiceAgreement"("id","requestId","bidId","communityId","providerUserId","amountCents","pricingBasis","perHomeCents","scope","lockedHomeCount","updatedAt") VALUES ('az','rz','bw','hoa','prov',1,'rate_card',1,'s',0,now())$q$, 'accepted bid');

-- The real award order in one transaction: request, winning and losing bids, agreement, frozen card, board finalization.
INSERT INTO "HoaServiceRequest"("id","communityId","createdByUserId","title","category","description","kind","status","serviceTemplateKey","serviceTemplateSnapshot","serviceTemplateHash","participantsLockedAt","biddingClosesAt","updatedAt")
  VALUES ('r5','hoa','mgr','Pool 2','pool_care','d','optional_group','open_for_bids','pool_care',:'snap',:hash,now(),now()+interval '7 days',now());
SELECT expect_ok('two providers bid rate cards', format($q$
  INSERT INTO "ServiceBid"("id","requestId","providerUserId","amountCents","pricingBasis","perHomeCents","scope","status","updatedAt") VALUES ('b51','r5','prov',17000,'rate_card',17000,'s','submitted',now()),('b52','r5','prov2',16000,'rate_card',16000,'s','submitted',now());
  INSERT INTO "ServiceBidRateCard"("id","bidId","bidVersion","serviceKey","templateHash","rateCard") VALUES ('c51','b51',1,'pool_care',%s,%L),('c52','b52',1,'pool_care',%s,%L)$q$,
  :'hash', :'card', :'hash', replace(:'card','"3_5":17000','"3_5":16000')));
SELECT expect_ok('full award sequence with board finalization', format($q$
  UPDATE "HoaServiceRequest" SET "status"='awarded',"awardedAt"=now() WHERE "id"='r5';
  UPDATE "ServiceBid" SET "status"='accepted' WHERE "id"='b52';
  UPDATE "ServiceBid" SET "status"='rejected' WHERE "id"='b51';
  INSERT INTO "ServiceAgreement"("id","requestId","bidId","communityId","providerUserId","awardedByUserId","amountCents","pricingBasis","perHomeCents","scope","lockedHomeCount","updatedAt") VALUES ('a5','r5','b52','hoa','prov2','mgr',16000,'rate_card',16000,'s',0,now());
  INSERT INTO "ServiceAgreementRateCard"("agreementId","bidId","bidVersion","serviceKey","templateHash","templateSnapshot","rateCard") SELECT 'a5','b52',1,'pool_care',"templateHash",%L::jsonb,"rateCard" FROM "ServiceBidRateCard" WHERE "id"='c52';
  SELECT bundleen_finalize_board_award('r5','b52','mgr')$q$, :'snap'));
SELECT expect_err('template request with home limits', format($q$INSERT INTO "HoaServiceRequest"("id","communityId","createdByUserId","title","category","description","kind","minHomes","serviceTemplateKey","serviceTemplateSnapshot","serviceTemplateHash","updatedAt") VALUES ('r6','hoa','mgr','P','pool_care','d','optional_group',3,'pool_care',%L,%s,now())$q$, :'snap', :'hash'), 'service_template_shape');

-- #122 part 2: residents join an awarded standard service.
\set snap2 '{"version":1,"serviceKey":"pool_care","category":"pool_care","displayName":"Weekly pool care","priceQuestions":[{"key":"pool_size","answers":[{"key":"standard","baseline":true},{"key":"large"}]},{"key":"spa","answers":[{"key":"no","baseline":true},{"key":"yes"}]}]}'
\set hash2 '''dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd'''
INSERT INTO "User"("id","clerkUserId","email","fullName","role","isVerified","updatedAt") VALUES
 ('res1','c_res1','res1@x.invalid','Resident One','homeowner',true,now()),('res2','c_res2','res2@x.invalid','Resident Two','homeowner',true,now());
INSERT INTO "CommunityUnit"("id","communityId","label","updatedAt") VALUES ('u1','hoa','Home 1',now()),('u2','hoa','Home 2',now());
INSERT INTO "CommunityMembership"("id","communityId","userId","unitId","status","updatedAt") VALUES ('m1','hoa','res1','u1','active',now()),('m2','hoa','res2','u2','active',now());
INSERT INTO "HoaServiceRequest"("id","communityId","createdByUserId","title","category","description","kind","status","serviceTemplateKey","serviceTemplateSnapshot","serviceTemplateHash","participantsLockedAt","biddingClosesAt","updatedAt")
  VALUES ('r7','hoa','mgr','Pool 3','pool_care','d','optional_group','open_for_bids','pool_care',:'snap2',:hash2,now(),now()+interval '7 days',now());
BEGIN;
INSERT INTO "ServiceBid"("id","requestId","providerUserId","amountCents","pricingBasis","perHomeCents","scope","status","updatedAt") VALUES ('b7','r7','prov',17000,'rate_card',17000,'s','submitted',now());
INSERT INTO "ServiceBidRateCard"("id","bidId","bidVersion","serviceKey","templateHash","rateCard") VALUES ('c7x','b7',1,'pool_care',:hash2,:'card');
UPDATE "HoaServiceRequest" SET "status"='awarded',"awardedAt"=now() WHERE "id"='r7';
UPDATE "ServiceBid" SET "status"='accepted' WHERE "id"='b7';
INSERT INTO "ServiceAgreement"("id","requestId","bidId","communityId","providerUserId","awardedByUserId","amountCents","pricingBasis","perHomeCents","scope","lockedHomeCount","updatedAt") VALUES ('a7','r7','b7','hoa','prov','mgr',17000,'rate_card',17000,'s',0,now());
INSERT INTO "ServiceAgreementRateCard"("agreementId","bidId","bidVersion","serviceKey","templateHash","templateSnapshot","rateCard") SELECT 'a7','b7',1,'pool_care',:hash2,:'snap2'::jsonb,"rateCard" FROM "ServiceBidRateCard" WHERE "id"='c7x';
COMMIT;

\set join 'INSERT INTO "ServiceTemplateEnrollment"("id","agreementId","requestId","communityId","unitId","membershipId","payerUserId","answers","templateHash","feeBps","feeMinCents") VALUES '
SELECT expect_ok('resident joins with valid answers', format(:'join' || $q$('e1','a7','r7','hoa','u1','m1','res1','{"pool_size":"large","spa":"no"}',%L,1000,200)$q$, :hash2));
SELECT expect_err('same home joins twice', format(:'join' || $q$('e2','a7','r7','hoa','u1','m1','res1','{"pool_size":"standard","spa":"no"}',%L,1000,200)$q$, :hash2), 'one_active_per_home');
SELECT expect_err('missing answer', format(:'join' || $q$('e3','a7','r7','hoa','u2','m2','res2','{"pool_size":"standard"}',%L,1000,200)$q$, :hash2), 'valid answers');
SELECT expect_err('unknown answer', format(:'join' || $q$('e3','a7','r7','hoa','u2','m2','res2','{"pool_size":"olympic","spa":"no"}',%L,1000,200)$q$, :hash2), 'valid answers');
SELECT expect_err('extra answer', format(:'join' || $q$('e3','a7','r7','hoa','u2','m2','res2','{"pool_size":"standard","spa":"no","heater":"yes"}',%L,1000,200)$q$, :hash2), 'valid answers');
SELECT expect_err('another template version', format(:'join' || $q$('e3','a7','r7','hoa','u2','m2','res2','{"pool_size":"standard","spa":"no"}',%L,1000,200)$q$, repeat('e',64)), 'valid answers');
SELECT expect_err('someone else''s home', format(:'join' || $q$('e3','a7','r7','hoa','u1','m2','res2','{"pool_size":"standard","spa":"no"}',%L,1000,200)$q$, :hash2), 'valid answers');
SELECT expect_err('a non-member paying', format(:'join' || $q$('e3','a7','r7','hoa','u2','m2','res1','{"pool_size":"standard","spa":"no"}',%L,1000,200)$q$, :hash2), 'valid answers');
SELECT expect_err('a cancelled membership', format($q$UPDATE "CommunityMembership" SET "status"='removed' WHERE "id"='m2'; $q$ || :'join' || $q$('e3','a7','r7','hoa','u2','m2','res2','{"pool_size":"standard","spa":"no"}',%L,1000,200)$q$, :hash2), 'valid answers');
SELECT expect_err('answers change after joining', $q$UPDATE "ServiceTemplateEnrollment" SET "answers"='{"pool_size":"standard","spa":"no"}' WHERE "id"='e1'$q$, 'only be cancelled');
SELECT expect_err('enrollments are never deleted', $q$DELETE FROM "ServiceTemplateEnrollment" WHERE "id"='e1'$q$, 'never deleted');
SELECT expect_err('cancel without a time', $q$UPDATE "ServiceTemplateEnrollment" SET "status"='cancelled' WHERE "id"='e1'$q$, 'only be cancelled');
SELECT expect_ok('resident cancels any time', $q$UPDATE "ServiceTemplateEnrollment" SET "status"='cancelled',"cancelledAt"=now() WHERE "id"='e1'$q$);
SELECT expect_err('cancelled stays cancelled', $q$UPDATE "ServiceTemplateEnrollment" SET "status"='active',"cancelledAt"=NULL WHERE "id"='e1'$q$, 'only be cancelled');
SELECT expect_ok('the home can join again after cancelling', format(:'join' || $q$('e4','a7','r7','hoa','u1','m1','res1','{"pool_size":"standard","spa":"yes"}',%L,1000,200)$q$, :hash2));
-- A whole-job agreement on a normal request (created with its own award rules in one transaction).
BEGIN;
UPDATE "HoaServiceRequest" SET "awardedAt"=now() WHERE "id"='rv';
INSERT INTO "ServiceAgreement"("id","requestId","bidId","communityId","providerUserId","awardedByUserId","amountCents","pricingBasis","scope","lockedHomeCount","updatedAt") VALUES ('aw','rv','bw','hoa','prov','mgr',50000,'total','s',1,now());
COMMIT;
SELECT expect_err('joining a whole-job agreement', format(:'join' || $q$('e5','aw','rv','hoa','u1','m1','res1','{"pool_size":"standard","spa":"no"}',%L,1000,200)$q$, :hash2), 'valid answers');
-- Review follow-ups: a resident who leaves the HOA or moves home stops being enrolled.
SELECT expect_ok('removing a membership cancels its enrollment', $q$UPDATE "CommunityMembership" SET "status"='removed' WHERE "id"='m1'$q$);
SELECT expect_ok('the removed resident''s enrollment is cancelled with a time', $q$DO $d$ BEGIN
  IF EXISTS (SELECT 1 FROM "ServiceTemplateEnrollment" WHERE "membershipId"='m1' AND ("status"<>'cancelled' OR "cancelledAt" IS NULL)) THEN RAISE EXCEPTION 'still active'; END IF;
END $d$$q$);
SELECT expect_ok('restored resident joins again', format($q$UPDATE "CommunityMembership" SET "status"='active' WHERE "id"='m1'; $q$ || :'join' || $q$('e6','a7','r7','hoa','u1','m1','res1','{"pool_size":"large","spa":"yes"}',%L,1000,200)$q$, :hash2));
INSERT INTO "CommunityUnit"("id","communityId","label","updatedAt") VALUES ('u3','hoa','Home 3',now());
SELECT expect_ok('moving to another home cancels the old home''s enrollment', $q$UPDATE "CommunityMembership" SET "unitId"='u3' WHERE "id"='m1'; DO $d$ BEGIN
  IF (SELECT "status" FROM "ServiceTemplateEnrollment" WHERE "id"='e6') <> 'cancelled' THEN RAISE EXCEPTION 'still active'; END IF;
END $d$$q$);
SELECT expect_err('truncate gives the real reason', $q$TRUNCATE "ServiceTemplateEnrollment"$q$, 'never deleted');
-- #118: home details and the fee settings a sign-up was quoted with.
SELECT expect_ok('save a shared home detail', $q$INSERT INTO "CommunityUnitHomeDetail"("unitId","detailKey","answerKey","updatedByUserId") VALUES ('u1','pool_size','large','res1')$q$);
SELECT expect_err('one value per detail per home', $q$INSERT INTO "CommunityUnitHomeDetail"("unitId","detailKey","answerKey") VALUES ('u1','pool_size','standard')$q$, 'duplicate key');
SELECT expect_err('a detail that is not shared', $q$INSERT INTO "CommunityUnitHomeDetail"("unitId","detailKey","answerKey") VALUES ('u1','owner_name','bob')$q$, 'known_detail');
SELECT expect_err('an answer the detail does not have', $q$INSERT INTO "CommunityUnitHomeDetail"("unitId","detailKey","answerKey") VALUES ('u1','spa','maybe')$q$, 'known_detail');
SELECT expect_ok('update a home detail', $q$UPDATE "CommunityUnitHomeDetail" SET "answerKey"='standard',"updatedAt"=now() WHERE "unitId"='u1' AND "detailKey"='pool_size'$q$);
SELECT expect_err('sign-up without fee settings', format($q$INSERT INTO "ServiceTemplateEnrollment"("id","agreementId","requestId","communityId","unitId","membershipId","payerUserId","answers","templateHash") VALUES ('e7','a7','r7','hoa','u2','m2','res2','{"pool_size":"standard","spa":"no"}',%L)$q$, :hash2), 'valid answers');
SELECT expect_err('fee rate out of range', format($q$INSERT INTO "ServiceTemplateEnrollment"("id","agreementId","requestId","communityId","unitId","membershipId","payerUserId","answers","templateHash","feeBps","feeMinCents") VALUES ('e7','a7','r7','hoa','u2','m2','res2','{"pool_size":"standard","spa":"no"}',%L,10001,200)$q$, :hash2), 'fee_settings');
SELECT expect_ok('the same sign-up with fee settings', format(:'join' || $q$('e7','a7','r7','hoa','u2','m2','res2','{"pool_size":"standard","spa":"no"}',%L,1000,200)$q$, :hash2));
SELECT expect_err('fee settings cannot change on cancel', $q$UPDATE "ServiceTemplateEnrollment" SET "status"='cancelled',"cancelledAt"=now(),"feeBps"=0 WHERE "status"='active'$q$, 'only be cancelled');
-- #128: yard details are shared home details too.
SELECT expect_ok('save a yard detail', $q$INSERT INTO "CommunityUnitHomeDetail"("unitId","detailKey","answerKey") VALUES ('u1','shrubs','from_6_to_10')$q$);
SELECT expect_err('a yard answer that does not exist', $q$INSERT INTO "CommunityUnitHomeDetail"("unitId","detailKey","answerKey") VALUES ('u1','lawn_size','huge')$q$, 'known_detail');
-- #128: home size is a shared home detail.
SELECT expect_ok('save the home size', $q$INSERT INTO "CommunityUnitHomeDetail"("unitId","detailKey","answerKey") VALUES ('u1','home_size','from_3000_sqft')$q$);
