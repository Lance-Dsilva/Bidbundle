-- Read-only production preflight. Execute against the intended production database
-- using an existing read-only connection; do not paste credentials into commands/chat.
-- Outputs only migration names/checksums/status, object existence and row counts.
BEGIN READ ONLY;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '30s';
WITH expected(name,checksum) AS (VALUES
('20260808020000_initial_auth','a935d0f2b3f56ccec49318eaa6fe3dd69b22617c972801ce7de7a125375e8fb3'),
('20260808194344_profile_data','d6f18b10f0b4c31fe2f5e4c7f63bd1fb926df10acb3a47d105aa132ded126ab7'),
('20260812120000_community_roles_admin_portal','144e16280d5dfbceb1eeb6b2abe7c2c9fb0f3bfe279aa67f629f4847b0ce7d6e'),
('20260812234000_admin_access_control','4d992632783fcfcf7cb6010ccaa826bf42920e645803d65e2b8c35629bb5efde'),
('20260813163000_automatic_neighborhood_placement','506756c46a0abcb63d89207535c5ca6e91fe5f4e149992d60c4e64f3eb114491'),
('20260814010000_allow_system_audit_actor','6240913b4b52288b94205f20d7472a412eb00c32a9f42de5f54dd7dd8036820b'),
('20260814210000_hoa_manager_workflows','c33432fbaab1e55c2e98523b5750afdf3c35b3191fcac5f1b5dc76930c58fb30'),
('20260816090000_hoa_first_marketplace','9ea0d329c63f4b2dc76e67daec4075ff8f73e3bcb556ed21c1f5ef549f2095ce'),
('20260821000000_ai_assistant','a4ab5aec1ad75b958edc46c465dbe16393a2d20070671ace3cde7fd173f6433d'),
('20260821150000_notification_events','cae1acc6d48168fd748c37b0f8ee9132197879f7f98de91ae48f5fe7f40bf4d8'),
('20260823090000_provider_coverage_map','88db528d7e7296a0878282a83eca56cb95cdfd6a46523736b0cfa1c50278eda1'),
('20260823120000_support_and_broadcasts','d983b7bf1b699bd70a6056546ce9406b9cd600f6cf45ecf9999ae4e82d2022f6'),
('20260827090000_homeowner_individual_requests','6a8947071f5f5408a356e05a1323aa5570fe064d2e367010596dd2275010c68f'),
('20260829090000_shared_marketplace_and_address_verification','44ea944eba34caee7621b00de1d65032e8c07ba37d3d4dfa9c454da58c1b2ce3'),
('20260830090000_hoa_amenities','16023dca8b86ac37ccc5b310e1673ecc8dfbef3766fc17e261b648abd6784877'),
('20260830170000_standalone_staff_invitations','c4e25ec64ec2b64764e3a5d6f89e3b4a116e91f61d631137e5405691e237aeb2'),
('20260830171000_hoa_staff_identity','d26380d30c9e7965cdcc1ffcb6e45544ed3e2be95229d1da846d19131f07634e'),
('20260831190000_admin_provider_tickets','e6a7b3fe7ffd6eb5327d3dba7ff9c2cc035dfc08e0216d116569a1c5338abc0f'),
('20260831200000_bundleen_staff_management','c7bc4f9cf082832bd13a685fb4c744ce6c00166ec007f2f2e24543f7d244673a'),
('20260901085900_conversation_notification_kind','eec9179303267ac77aa156e60adaf314446437bef4117e5271245471284bed2c'),
('20260901090000_service_conversations','ec74c929221e3374731e9162edd9d36a6d6cc38322096f336a21f82ab6b2ed62'),
('20261026190000_service_category_catalog','3f29b02195c538877b6bb4b7dce3ab1b70553442a2cec62ebf43adb7211102ec'),
('20261028090000_neighborhood_participation_validation','51bec2b9184ae7f29f2a31da2092185bb7a1078e6c97d370d90ae33e4d208073'),
('20261028150000_neighborhood_request_creators','ecf2b58e3f181c6e6d4d0c37dcf677a07b016d0c3be9d8f69075be605abe533e'),
('20261028170000_community_interest','d675779ef1058b6b64604d3dac4257ae54dc702da0ade704f776bf1b8b82f22f'),
('20261028190000_early_award_bid_and_visit_guards','31dfdcc66bace9ac8309719686ed56281e3456ac1f918b3ff47b054e3ea904b9'),
('20261030180000_restore_neighborhood_enrollment_guard','cbd3fcd630a74e8f48f1b2b612cdb9f9eb2a904058c7cc86668992c1c1600bbb'),
('20261109090000_provider_credential_documents','9f8b50d5337cc00ce9412a8bec3f33a4a2fdd587c64368fbafce9d0419fae9b3'),
('20261109091000_provider_award_credential_guard','7885660edcc88d0d072067d5ba894fd49d4c131b1078b569cfc699fc7d3a61b9'),
('20261109092000_provider_policy_authority_guard','41095cafe98844a65100e6212ee4fb4b4b18d1f8ccb056a1bd270f28178c8aa9'),
('20261109093000_provider_policy_exact_admin_identity','0507331ba94fd75f63973064156301afc2650bc933d98e23e943fb10632ff2d6'),
('20261110000000_restore_community_baseline_guards','32ffadd28dc6a0fae2d84c42ed8fa3cb641fb4ffadafdacf5f3a689ce76f5d26'),
('20261110120000_pool_bid_template','6d150710967ad679541897ae769dfa9c90463a594d2bc8cfd5df29cef84c1c06'),
('20261110150000_visit_photo_proof','8328bb3036ca1a73c30de2b5dc72ba90ec2dc14e65379f5f52274789618785d0'),
('20261116000000_visit_billing_allocation','139fe8b1f9fdd322ced1c9bff16c4358a10e967b4bf4b46349bf77cb27e7679a'),
('20261116001000_visit_billing_consent','a789ea6a1b6f34f53e7f2fe4d6e0844c1505cc2eaee2a1da6e307002daa217ce'),
('20261116002000_stripe_test_event_inbox','eab0dc5cba0f5026127f9cc81377ec570323d4d76beb94dc741e82989d505d75'),
('20261116003000_stripe_test_customer','36cae73166b56f4ad7a209728af04cd0b9a52d0eaa10508a489f109a5bf9ce1f'),
('20261116004000_stripe_test_card','b193fa87426eb2df23bfbb7674f644db2bf7a9dfa501fe014b90fc71c24216ea'),
('20261116005000_stripe_test_connect','7c6588b1aa021fdcad414a6cc3fe945ea19f8eee23389ceabcd327b2b0e25b3f'),
('20261116006000_stripe_test_payment','ba6178eb217626e83f1bff97bffe431412610cbdb6ef6d593610c68311d49a7c'),
('20261116007000_stripe_test_transfer_attempt','e9ed297b0b41aca3428b8dca912803247e35d1e6e6e816d4574ef62fa34ab3ca'),
('20261116010000_price_ladder_commitments','f5bfa24f1a0784cde4cfdaca33196ad414d73b41343889475f23ae08fb1a45b2'),
('20261116010000_service_quality_intake','d3b2aa0fb845e450e6224c6eabaa9f572398e9d27b840dda1344c31d67089cf9'),
('20261116011000_service_quality_photos','2bef081d5d482f71aeb50ca01e55e8d658479d8c9eb9a3a8c62a6c16e2303917'),
('20261121000000_stripe_test_award_payout_guard','17fd59818c596e69edc6367ea507cb9ca39ec9ccd6d263acf8f30b7373fa7397'),
('20261121001000_stripe_test_payment_recovery','1b1af5b8ce712a1c45a834ecc7044a815d8c3b204d8ab743e47cb9d67ffd82f9'),
('20261121002000_enrollment_billing_authorization','c091261ecabb7ec923b827f552830a70f6abcc62a5d93f75f99af1b660527f79'),
('20261121003000_stripe_test_refunds','e185da63bc317dd1fd235ebc6238accc53486b5daa3742b1ee1b49cd26fe5329'),
('20261121004000_quality_financial_resolution','7b0fbd7abd21d62b0ddf2201575c28c568c33ac9d70b701765b2e047cf9ae3e7'),
('20261121005000_stripe_financial_observations','b9425c7ffda012c86e48beb76e20c688eeb56ad3bffd1a609392fb98e6b07edf'),
('20261121006000_payment_receipt_email','bb48bc380ac84a13ed88963c0c25235d526314828d2b6d8e81547b9b0dc2b77c')
)
SELECT e.name, CASE WHEN m.id IS NULL THEN 'pending'
 WHEN m.rolled_back_at IS NOT NULL THEN 'rolled_back'
 WHEN m.finished_at IS NULL THEN 'BLOCKER_unfinished'
 WHEN m.checksum<>e.checksum THEN 'BLOCKER_checksum_mismatch'
 ELSE 'applied_matching' END AS status
FROM expected e LEFT JOIN "_prisma_migrations" m ON m.migration_name=e.name
ORDER BY e.name;
SELECT migration_name, 'BLOCKER_unknown_migration' AS status FROM "_prisma_migrations"
WHERE rolled_back_at IS NULL AND migration_name NOT IN (
'20260808020000_initial_auth','20260808194344_profile_data','20260812120000_community_roles_admin_portal','20260812234000_admin_access_control','20260813163000_automatic_neighborhood_placement','20260814010000_allow_system_audit_actor','20260814210000_hoa_manager_workflows','20260816090000_hoa_first_marketplace','20260821000000_ai_assistant','20260821150000_notification_events','20260823090000_provider_coverage_map','20260823120000_support_and_broadcasts','20260827090000_homeowner_individual_requests','20260829090000_shared_marketplace_and_address_verification','20260830090000_hoa_amenities','20260830170000_standalone_staff_invitations','20260830171000_hoa_staff_identity','20260831190000_admin_provider_tickets','20260831200000_bundleen_staff_management','20260901085900_conversation_notification_kind','20260901090000_service_conversations','20261026190000_service_category_catalog','20261028090000_neighborhood_participation_validation','20261028150000_neighborhood_request_creators','20261028170000_community_interest','20261028190000_early_award_bid_and_visit_guards','20261030180000_restore_neighborhood_enrollment_guard','20261109090000_provider_credential_documents','20261109091000_provider_award_credential_guard','20261109092000_provider_policy_authority_guard','20261109093000_provider_policy_exact_admin_identity','20261110000000_restore_community_baseline_guards','20261110120000_pool_bid_template','20261110150000_visit_photo_proof','20261116000000_visit_billing_allocation','20261116001000_visit_billing_consent','20261116002000_stripe_test_event_inbox','20261116003000_stripe_test_customer','20261116004000_stripe_test_card','20261116005000_stripe_test_connect','20261116006000_stripe_test_payment','20261116007000_stripe_test_transfer_attempt','20261116010000_price_ladder_commitments','20261116010000_service_quality_intake','20261116011000_service_quality_photos','20261121000000_stripe_test_award_payout_guard','20261121001000_stripe_test_payment_recovery','20261121002000_enrollment_billing_authorization','20261121003000_stripe_test_refunds','20261121004000_quality_financial_resolution','20261121005000_stripe_financial_observations','20261121006000_payment_receipt_email');
SELECT name, to_regclass('public."'||name||'"') IS NOT NULL AS present
FROM unnest(ARRAY['User','ProviderProfile','Community','CommunityUnit','HoaServiceRequest','HoaRequestParticipation','ServiceBid','ServiceAgreement','ServiceOccurrence','ServiceVisit','SupportTicket','OutboxEvent']) name;
DO $$ DECLARE n bigint; t text; BEGIN
 FOREACH t IN ARRAY ARRAY['ServiceVisit','ServiceQualityClaim','StripeTestPayment','EnrollmentBillingConsent','AgreementBillingAuthorization'] LOOP
  IF to_regclass('public."'||t||'"') IS NOT NULL THEN
   EXECUTE format('SELECT count(*) FROM %I',t) INTO n;
   RAISE NOTICE '% rows: %',t,n;
  END IF;
 END LOOP;
 IF to_regclass('public."ServiceQualityClaim"') IS NOT NULL THEN
  EXECUTE 'SELECT count(*) FROM "ServiceQualityClaim" WHERE "resolution" NOT IN (''reported'',''redo_pending'',''refund_pending'',''redo_complete'',''refund_complete'')' INTO n;
  RAISE NOTICE 'Invalid quality resolution rows (must zero): %',n;
 END IF;
 IF EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='HoaServiceRequest' AND column_name='stripeTestEnrollmentRequired') THEN
  EXECUTE 'SELECT count(*) FROM "HoaServiceRequest" WHERE "stripeTestEnrollmentRequired"' INTO n;
  RAISE NOTICE 'Persistently billing-bound requests (flags-off does not unbind): %',n;
 END IF;
 IF EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='StripeTestPayment' AND column_name='providerReversedCents') THEN
  EXECUTE 'SELECT count(*) FROM "StripeTestPayment" WHERE ("transferAttemptedAt" IS NOT NULL OR "stripeTransferId" IS NOT NULL) AND ("amountCents"<=0 OR "providerAmountCents"<=0 OR "providerReversedCents">"providerAmountCents")' INTO n;
  RAISE NOTICE 'Invalid historical transfer backfill rows (must zero): %',n;
 END IF;
END $$;
ROLLBACK;
