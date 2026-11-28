import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import pg from 'pg';

const flags = ['STRIPE_TEST_CONNECT', 'STRIPE_TEST_CARD_SETUP', 'STRIPE_TEST_PAYMENTS', 'STRIPE_TEST_TRANSFERS', 'STRIPE_TEST_REFUNDS', 'STRIPE_TEST_WEBHOOK_INTAKE'];
const requiredTables = ['User','ProviderProfile','Community','CommunityUnit','HoaServiceRequest','HoaRequestParticipation','ServiceBid','ServiceAgreement','ServiceOccurrence','ServiceVisit','SupportTicket','OutboxEvent'];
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
export async function verifyStripeBetaRelease({ env=process.env, client, manifest }) {
  if (env.VERIFY_STRIPE_BETA_RELEASE !== '1') return { skipped:true };
  if (flags.some(name=>env[name] === '1') || Object.keys(env).some(name=>name.startsWith('STRIPE_TEST_') && env[name]==='1')) throw new Error('Disabled beta requires all Stripe test flags off');
  if (['STRIPE_SECRET_KEY','NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY','STRIPE_WEBHOOK_SECRET','STRIPE_CONNECT_WEBHOOK_SECRET'].some(name=>Boolean(env[name]?.trim()))) throw new Error('Disabled beta requires Stripe credentials unset');
  if (!manifest?.size) throw new Error('Migration manifest is empty');
  let begun=false;
  try {
    await client.query('BEGIN READ ONLY'); begun=true;
    await client.query("SET LOCAL lock_timeout='3s'");
    await client.query("SET LOCAL statement_timeout='30s'");
    const {rows:history}=await client.query('SELECT migration_name, checksum, finished_at FROM "_prisma_migrations" WHERE rolled_back_at IS NULL');
    const seen=new Set();
    for(const row of history){
      if(seen.has(row.migration_name) || !manifest.has(row.migration_name) || !row.finished_at || manifest.get(row.migration_name)!==row.checksum) {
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
    }
    const ordered=[...manifest.keys()].sort();
    const baseline=ordered.filter(name=>name.slice(0,14)<='20261110150000');
    if(!baseline.length || baseline.some(name=>!seen.has(name))) throw new Error('Approved baseline migration history is missing');
    let gap=false;
    for(const name of ordered){
      if(!seen.has(name)) gap=true;
      else if(gap) throw new Error('Applied migration history has a missing predecessor');
    }
    const {rows:tables}=await client.query("SELECT table_name FROM information_schema.tables WHERE table_schema='public'");
    const present=new Set(tables.map(row=>row.table_name));
    if(requiredTables.some(name=>!present.has(name))) throw new Error('Required production tables are missing');
    const {rows:columns}=await client.query("SELECT table_name,column_name FROM information_schema.columns WHERE table_schema='public'");
    const has=(t,c)=>columns.some(row=>row.table_name===t&&row.column_name===c);
    async function zero(sql){const {rows}=await client.query(sql);if(rows.length!==1 || !/^0$/.test(String(rows[0].count)))throw new Error('Production rows are incompatible with disabled beta rollout');}
    if(has('HoaServiceRequest','stripeTestEnrollmentRequired')) await zero('SELECT count(*) AS count FROM "HoaServiceRequest" WHERE "stripeTestEnrollmentRequired"');
    if(present.has('ServiceQualityClaim')){
      await zero(`SELECT count(*) AS count FROM "ServiceQualityClaim" WHERE "resolution" NOT IN ('reported','redo_pending','refund_pending','redo_complete','refund_complete')`);
      if(has('ServiceQualityClaim','resolvedAt'))await zero(`SELECT count(*) AS count FROM "ServiceQualityClaim" WHERE ("resolvedAt" IS NOT NULL) IS DISTINCT FROM ("resolution" IN ('redo_complete','refund_complete'))`);
    }
    if(present.has('StripeTestPayment')){
      if(!['transferAttemptedAt','stripeTransferId','amountCents','providerAmountCents','providerReversedCents'].every(c=>has('StripeTestPayment',c)))throw new Error('Partial Stripe payment schema requires review');
      await zero('SELECT count(*) AS count FROM "StripeTestPayment" WHERE ("transferAttemptedAt" IS NOT NULL OR "stripeTransferId" IS NOT NULL) AND ("amountCents"<=0 OR "providerAmountCents"<=0 OR "providerReversedCents">"providerAmountCents")');
    }
    return {skipped:false,applied:history.length,pending:manifest.size-history.length};
  } finally { if(begun)await client.query('ROLLBACK'); }
}
async function main(){
  if(process.env.VERIFY_STRIPE_BETA_RELEASE!=='1'){console.log('Stripe beta release preflight disabled');return;}
  const connectionString=process.env.DIRECT_URL || process.env.DATABASE_URL;
  if(!connectionString)throw new Error('Production database connection is unavailable');
  const manifest=await migrationManifest(path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../prisma/migrations'));
  const client=new pg.Client({connectionString,connectionTimeoutMillis:10000,query_timeout:35000});
  try{await client.connect();const result=await verifyStripeBetaRelease({client,manifest});console.log(`Stripe disabled-beta preflight passed: ${result.applied} applied, ${result.pending} pending migrations`);}finally{await client.end();}
}
if(process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) main().catch(error=>{
  const safeMessages = new Set([
    'Migration manifest is empty', 'Disabled beta requires all Stripe test flags off',
    'Disabled beta requires Stripe credentials unset', 'Migration history is incompatible with this release',
    'Approved baseline migration history is missing', 'Applied migration history has a missing predecessor',
    'Required production tables are missing', 'Production rows are incompatible with disabled beta rollout',
    'Partial Stripe payment schema requires review', 'Production database connection is unavailable',
  ]);
  const reason = safeMessages.has(error?.message) ? error.message : 'Database connection or query failed';
  const code = /^[A-Z0-9_]{2,30}$/.test(String(error?.code ?? '')) ? String(error.code) : 'not_available';
  if (error?.releaseDiagnostic) console.error('Migration diagnostic: ' + JSON.stringify(error.releaseDiagnostic));
  console.error(`Stripe disabled-beta preflight failed: ${reason}; code=${code}. Credentials and database details suppressed.`);
  process.exitCode=1;
});
