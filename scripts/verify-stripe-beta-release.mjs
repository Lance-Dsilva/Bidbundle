import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import pg from 'pg';

const LEGACY_NAME='20260812120000_community_roles_admin_portal';
const LEGACY_CANONICAL='144e16280d5dfbceb1eeb6b2abe7c2c9fb0f3bfe279aa67f629f4847b0ce7d6e';
const LEGACY_RECORDED='ee7511303caf5a0d051d224ff5003fa68bbc1d0112a1ccab50f658215e435389';
const RESTORE_NAME='20261110000000_restore_community_baseline_guards';
const RESTORE_CHECKSUM='32ffadd28dc6a0fae2d84c42ed8fa3cb641fb4ffadafdacf5f3a689ce76f5d26';
const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])])):value;
const hashPairs=pairs=>createHash('sha256').update(JSON.stringify(pairs)).digest('hex');
// One reviewed out-of-order transition, not a general migration-gap exemption.
// The final repair makes sorted fresh installs and existing-main upgrades converge.
const BOARD_VENDOR_TRANSITION={
  from:'7a092b65bbf77ce6a17023144c4ca7ccf167721bb35332e77360326a83ee8d87',
  to:'ce08106e1458374c5a53dda19cbf73abbf56d489f3b8460696167af264a34235',
  pending:[
    ['20261110190000_vendor_sourcing','53c42298d011a62760f0a96fd3576c502b4fc6b92b1fb5009eb58fe6f5bf1c02'],
    ['20261111040000_board_review','bf91e65b01b53c6d967bc6bb31236281efc83db8610eecba67681a2d500bd005'],
    ['20261128000000_restore_vendor_ladder_bid_guards','99e56926e1c8c2b68f1bfd578aeb8235874a6ee0380899162a813eb61c8e80a0'],
  ],
};
// Exact combined release: canonical history must also verify its reviewed scoped catalog.
const COMBINED_RELEASE79='8861c2c52c3c1cc3e699a4a84f4fb15e0218282a5ca94a26cef95b4619f16368';
const flags = ['STRIPE_TEST_CONNECT', 'STRIPE_TEST_CARD_SETUP', 'STRIPE_TEST_PAYMENTS', 'STRIPE_TEST_TRANSFERS', 'STRIPE_TEST_REFUNDS', 'STRIPE_TEST_WEBHOOK_INTAKE'];
const requiredTables = ['User','ProviderProfile','Community','CommunityUnit','HoaServiceRequest','HoaRequestParticipation','ServiceBid','ServiceAgreement','ServiceOccurrence','ServiceVisit','SupportTicket','OutboxEvent'];
const CHATTY_RELEASE80='0203760c3846b286e4810b96a339695f1393afcf61befd0006831846ae8301b7';
export async function migrationManifest(root) {
  const entries = await readdir(root, { withFileTypes: true });
  const manifest = new Map();
  for (const entry of entries.filter(e => e.isDirectory()).sort((a,b)=>a.name.localeCompare(b.name))) {
    const sql = await readFile(path.join(root,entry.name,'migration.sql'));
    manifest.set(entry.name,createHash('sha256').update(sql).digest('hex'));
  }
  if (!manifest.size) throw new Error('Migration manifest is empty');
  return manifest;
}
export async function verifyStripeBetaRelease({ env=process.env, client, manifest, collectCommunitySchema, references, databaseOnly=false }) {
  if (!databaseOnly && env.VERIFY_STRIPE_BETA_RELEASE !== '1') return { skipped:true };
  const mode=env.STRIPE_BETA_RELEASE_MODE ?? 'disabled';
  if (!databaseOnly) {
  if(!['disabled','sandbox','sandbox-trial'].includes(mode))throw new Error('Unknown Stripe beta release mode');
  if(mode==='disabled'){
    if (flags.some(name=>env[name] === '1') || Object.keys(env).some(name=>name.startsWith('STRIPE_TEST_') && env[name]==='1')) throw new Error('Disabled beta requires all Stripe test flags off');
    if (['STRIPE_SECRET_KEY','NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY','STRIPE_WEBHOOK_SECRET','STRIPE_CONNECT_WEBHOOK_SECRET'].some(name=>Boolean(env[name]?.trim()))) throw new Error('Disabled beta requires Stripe credentials unset');
  }else{
    if(mode==='sandbox-trial'){
      if(env.STRIPE_TEST_CHECKOUT_TRIAL!=='1' || Object.keys(env).some(name=>name.startsWith('STRIPE_TEST_') && env[name]==='1' && name!=='STRIPE_TEST_CHECKOUT_TRIAL'))throw new Error('Sandbox trial requires only its Checkout flag enabled');
      if(!/^(sk|rk)_test_[A-Za-z0-9]+$/.test(env.STRIPE_SECRET_KEY??''))throw new Error('Sandbox trial requires a test-only secret key');
      if(env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY && !/^pk_test_[A-Za-z0-9]+$/.test(env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY))throw new Error('Sandbox trial cannot use a live publishable key');
    }else{
    if(flags.some(name=>env[name]!=='1') || Object.keys(env).some(name=>name.startsWith('STRIPE_TEST_') && env[name]==='1' && !flags.includes(name) && name!=='STRIPE_TEST_CHECKOUT_TRIAL'))throw new Error('Sandbox beta requires the exact enabled Stripe flag set');
    if(!/^(sk|rk)_test_[A-Za-z0-9]+$/.test(env.STRIPE_SECRET_KEY??'') || !/^pk_test_[A-Za-z0-9]+$/.test(env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY??'') || !['STRIPE_WEBHOOK_SECRET','STRIPE_CONNECT_WEBHOOK_SECRET'].every(name=>/^whsec_[A-Za-z0-9]+$/.test(env[name]??'')))throw new Error('Sandbox beta requires complete test-only credentials');
    }
    if(env.STRIPE_TEST_APP_URL!=='https://bundleen.com')throw new Error('Sandbox beta requires the approved application origin');
    if(['RECURRING_PLANS','RECURRING_TEST_PAYMENTS','HOA_REVENUE_SHARE','PRODUCT_ANALYTICS_ENABLED'].some(name=>env[name] && env[name]!=='0'))throw new Error('Unrelated beta programs must remain disabled');
  }
  }
  if (!manifest?.size) throw new Error('Migration manifest is empty');
  let begun=false;
  try {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY'); begun=true;
    await client.query("SET LOCAL lock_timeout='3s'");
    await client.query("SET LOCAL statement_timeout='30s'");
    const {rows:history}=await client.query('SELECT migration_name, checksum, finished_at FROM public."_prisma_migrations" WHERE rolled_back_at IS NULL');
    const seen=new Set();
    let legacyCompatibility=false;
    for(const row of history){
      const legacyMatch=row.migration_name===LEGACY_NAME && row.checksum===LEGACY_RECORDED && manifest.get(LEGACY_NAME)===LEGACY_CANONICAL;
      if(seen.has(row.migration_name) || !manifest.has(row.migration_name) || !row.finished_at || (manifest.get(row.migration_name)!==row.checksum && !legacyMatch)) {
        // Only repository-owned migration names and constrained digests are diagnostic data.
        const known = manifest.has(row.migration_name);
        const reason = seen.has(row.migration_name) ? 'duplicate' : !known ? 'unknown' : !row.finished_at ? 'unfinished' : 'checksum';
        const error = new Error('Migration history is incompatible with this release');
        error.releaseDiagnostic = {
          reason,
          migration: known && /^\d{14}_[a-z0-9_]+$/.test(row.migration_name) ? row.migration_name : 'not_disclosed',
          expected: known ? manifest.get(row.migration_name) : 'not_disclosed',
          recorded: /^[a-f0-9]{64}$/.test(row.checksum ?? '') ? row.checksum : 'not_disclosed',
        };
        throw error;
      }
      seen.add(row.migration_name);
      if(legacyMatch)legacyCompatibility=true;
    }
    const ordered=[...manifest.keys()].sort();
    const baseline=ordered.filter(name=>name.slice(0,14)<='20261110150000');
    if(!baseline.length || baseline.some(name=>!seen.has(name))) throw new Error('Approved baseline migration history is missing');
    const pairs=history.map(row=>[row.migration_name,manifest.get(row.migration_name)]).sort(([a],[b])=>a<b?-1:a>b?1:0);
    const historySha256=hashPairs(pairs);
    const manifestSha256=hashPairs(ordered.map(name=>[name,manifest.get(name)]));
    const boardVendorRepaired=historySha256===BOARD_VENDOR_TRANSITION.to && manifestSha256===BOARD_VENDOR_TRANSITION.to;
    const combinedRelease79=historySha256===COMBINED_RELEASE79 && manifestSha256===COMBINED_RELEASE79;
    const chattyUpgrade=manifestSha256===CHATTY_RELEASE80 && [COMBINED_RELEASE79,CHATTY_RELEASE80].includes(historySha256);
    let approved;
    const loadReferences=async()=>approved ??= references ?? JSON.parse(await readFile(new URL('./community-schema-references.json',import.meta.url),'utf8'));
    let gap=false, appliedAfterGap=false;
    for(const name of ordered){
      if(!seen.has(name)) gap=true;
      else if(gap) appliedAfterGap=true;
    }
    let boardVendorTransition=false;
    if(appliedAfterGap){
      const pending=ordered.filter(name=>!seen.has(name)).map(name=>[name,manifest.get(name)]);
      if(historySha256!==BOARD_VENDOR_TRANSITION.from ||
        manifestSha256!==BOARD_VENDOR_TRANSITION.to ||
        JSON.stringify(pending)!==JSON.stringify(BOARD_VENDOR_TRANSITION.pending)) {
        throw new Error('Applied migration history has a missing predecessor');
      }
      const refs=await loadReferences();
      const targets=Array.isArray(refs)?refs.filter(row=>row.historySha256===BOARD_VENDOR_TRANSITION.to):[];
      const sources=Array.isArray(refs)?refs.filter(row=>row.historySha256===BOARD_VENDOR_TRANSITION.from):[];
      const target=targets[0]?.schema;
      const categories=['environment','relations','enums','columns','constraints','indexes','triggers','functions'].sort();
      if(targets.length!==1 || sources.length!==1 || target?.format!=='community-schema-v1' ||
        target?.scopeSha256!==sources[0]?.schema?.scopeSha256 ||
        !/^[a-f0-9]{64}$/.test(target?.scopeSha256??'') || !/^[a-f0-9]{64}$/.test(target?.sha256??'') ||
        JSON.stringify(Object.keys(target?.categories??{}).sort())!==JSON.stringify(categories) ||
        categories.some(name=>!Number.isSafeInteger(target.categories[name]?.count) || target.categories[name].count<1 ||
          !/^[a-f0-9]{64}$/.test(target.categories[name]?.sha256??'') || !Array.isArray(target.categories[name]?.objects))) {
        throw new Error('Board vendor transition requires an approved repaired schema reference');
      }
      boardVendorTransition=true;
    }
    if(databaseOnly || legacyCompatibility || boardVendorTransition || boardVendorRepaired || combinedRelease79 || chattyUpgrade){
      if(manifest.get(RESTORE_NAME)!==RESTORE_CHECKSUM || !history.some(row=>row.migration_name===RESTORE_NAME && row.checksum===RESTORE_CHECKSUM && row.finished_at)) throw new Error('Legacy compatibility requires the exact restore migration');
      const refs=await loadReferences();
      const matches=Array.isArray(refs)?refs.filter(row=>row.historySha256===historySha256):[];
      if(matches.length!==1)throw new Error('No unique approved schema reference for legacy history');
      const collector=collectCommunitySchema ?? (await import('./community-schema-catalog.mjs')).collectCommunitySchema;
      const actual=await collector(client);const expected=matches[0].schema;
      const categoryNames=['environment','relations','enums','columns','constraints','indexes','triggers','functions'].sort();
      if(!actual || !expected || JSON.stringify(Object.keys(expected.categories??{}).sort())!==JSON.stringify(categoryNames) || actual.format!=='community-schema-v1' || actual.format!==expected.format || !actual.scopeSha256 || !expected.categories?.environment || JSON.stringify(canonical(actual))!==JSON.stringify(canonical(expected))) throw new Error('Legacy community schema does not match approved reference');
    }
    const {rows:tables}=await client.query("SELECT table_name FROM information_schema.tables WHERE table_schema='public'");
    const present=new Set(tables.map(row=>row.table_name));
    if(requiredTables.some(name=>!present.has(name))) throw new Error('Required production tables are missing');
    const {rows:columns}=await client.query("SELECT table_name,column_name FROM information_schema.columns WHERE table_schema='public'");
    const has=(t,c)=>columns.some(row=>row.table_name===t&&row.column_name===c);
    async function zero(sql){const {rows}=await client.query(sql);if(rows.length!==1 || !/^0$/.test(String(rows[0].count)))throw new Error('Production rows are incompatible with disabled beta rollout');}
    if(!databaseOnly && mode!=='sandbox' && has('HoaServiceRequest','stripeTestEnrollmentRequired')) await zero('SELECT count(*) AS count FROM "HoaServiceRequest" WHERE "stripeTestEnrollmentRequired"');
    if(present.has('ServiceQualityClaim')){
      await zero(`SELECT count(*) AS count FROM "ServiceQualityClaim" WHERE "resolution" NOT IN ('reported','redo_pending','refund_pending','redo_complete','refund_complete')`);
      if(has('ServiceQualityClaim','resolvedAt'))await zero(`SELECT count(*) AS count FROM "ServiceQualityClaim" WHERE ("resolvedAt" IS NOT NULL) IS DISTINCT FROM ("resolution" IN ('redo_complete','refund_complete'))`);
    }
    if(present.has('StripeTestPayment')){
      if(!['transferAttemptedAt','stripeTransferId','amountCents','providerAmountCents','providerReversedCents'].every(c=>has('StripeTestPayment',c)))throw new Error('Partial Stripe payment schema requires review');
      await zero('SELECT count(*) AS count FROM "StripeTestPayment" WHERE ("transferAttemptedAt" IS NOT NULL OR "stripeTransferId" IS NOT NULL) AND ("amountCents"<=0 OR "providerAmountCents"<=0 OR "providerReversedCents">"providerAmountCents")');
    }
    return {skipped:false,applied:history.length,pending:manifest.size-history.length,
      ...(boardVendorTransition?{transition:'board-vendor-68-to-71'}:{})};
  } finally { if(begun)await client.query('ROLLBACK'); }
}
async function main(){
  if(process.env.VERIFY_STRIPE_BETA_RELEASE!=='1'){console.log('Stripe beta release preflight disabled');return;}
  const connectionString=process.env.DIRECT_URL || process.env.DATABASE_URL;
  if(!connectionString)throw new Error('Production database connection is unavailable');
  const manifest=await migrationManifest(path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../prisma/migrations'));
  const client=new pg.Client({connectionString,connectionTimeoutMillis:10000,query_timeout:35000});
  try{await client.connect();const result=await verifyStripeBetaRelease({client,manifest});console.log(`Stripe beta preflight passed: ${result.applied} applied, ${result.pending} pending migrations`);}finally{await client.end();}
}
if(process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) main().catch(error=>{
  const safeMessages = new Set([
    'Sandbox trial requires only its Checkout flag enabled', 'Sandbox trial requires a test-only secret key', 'Sandbox trial cannot use a live publishable key',
    'Unknown Stripe beta release mode', 'Sandbox beta requires the exact enabled Stripe flag set',
    'Sandbox beta requires complete test-only credentials', 'Sandbox beta requires the approved application origin',
    'Unrelated beta programs must remain disabled', 'Migration manifest is empty', 'Disabled beta requires all Stripe test flags off',
    'Disabled beta requires Stripe credentials unset', 'Migration history is incompatible with this release',
    'Approved baseline migration history is missing', 'Applied migration history has a missing predecessor',
    'Board vendor transition requires an approved repaired schema reference',
    'Required production tables are missing', 'Production rows are incompatible with disabled beta rollout',
    'Partial Stripe payment schema requires review', 'Production database connection is unavailable',
    'Legacy compatibility requires the exact restore migration', 'No unique approved schema reference for legacy history', 'Legacy community schema does not match approved reference',
  ]);
  const reason = safeMessages.has(error?.message) ? error.message : 'Database connection or query failed';
  const code = /^[A-Z0-9_]{2,30}$/.test(String(error?.code ?? '')) ? String(error.code) : 'not_available';
  if (error?.releaseDiagnostic) console.error('Migration diagnostic: ' + JSON.stringify(error.releaseDiagnostic));
  console.error(`Stripe beta preflight failed: ${reason}; code=${code}. Credentials and database details suppressed.`);
  process.exitCode=1;
});
