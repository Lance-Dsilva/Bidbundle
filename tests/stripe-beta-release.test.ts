const serviceTemplateMigrations=[...(await migrationManifest(new URL('../prisma/migrations',import.meta.url).pathname)).keys()].filter(name=>name>='20261208').sort();
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import {it,expect,vi} from 'vitest';
// @ts-expect-error Build-time JavaScript verifier deliberately has no generated declarations.
import {verifyStripeBetaRelease,migrationManifest} from '../scripts/verify-stripe-beta-release.mjs';
const tables=['User','ProviderProfile','Community','CommunityUnit','HoaServiceRequest','HoaRequestParticipation','ServiceBid','ServiceAgreement','ServiceOccurrence','ServiceVisit','SupportTicket','OutboxEvent'];
function fixture(){const data={history:[{migration_name:'20261110150000_baseline',checksum:'abc',finished_at:new Date()}],tables:tables.map(table_name=>({table_name})),columns:[] as {table_name:string,column_name:string}[],count:'0'};const query=vi.fn(async(sql:string)=>{if(sql.includes('FROM public."_prisma_migrations"'))return{rows:data.history};if(sql.includes('information_schema.tables'))return{rows:data.tables};if(sql.includes('information_schema.columns'))return{rows:data.columns};if(sql.includes('count(*)'))return{rows:[{count:data.count}]};return{rows:[]};});return{data,query,client:{query},manifest:new Map([['20261110150000_baseline','abc'],['20261116000000_new','def']]),env:{VERIFY_STRIPE_BETA_RELEASE:'1'}};}
it('skips without rollout flag without DB access',async()=>{const f=fixture();expect(await verifyStripeBetaRelease({...f,env:{}})).toEqual({skipped:true});expect(f.query).not.toHaveBeenCalled();});
it.each(['STRIPE_TEST_PAYMENTS','STRIPE_TEST_WEBHOOK_INTAKE','STRIPE_TEST_FUTURE_MUTATION'])('rejects enabled %s before queries',async name=>{const f=fixture();await expect(verifyStripeBetaRelease({...f,env:{...f.env,[name]:'1'}})).rejects.toThrow('flags off');expect(f.query).not.toHaveBeenCalled();});
it.each(['STRIPE_SECRET_KEY','NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY','STRIPE_WEBHOOK_SECRET','STRIPE_CONNECT_WEBHOOK_SECRET'])('rejects configured %s',async name=>{const f=fixture();await expect(verifyStripeBetaRelease({...f,env:{...f.env,[name]:'synthetic'}})).rejects.toThrow('credentials unset');});
it('accepts matching baseline and pending additive migrations; always rolls back',async()=>{const f=fixture();expect(await verifyStripeBetaRelease(f)).toEqual({skipped:false,applied:1,pending:1});expect(f.query.mock.calls[0][0]).toBe('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');expect(f.query.mock.calls.at(-1)?.[0]).toBe('ROLLBACK');});
it.each(['checksum','unknown','unfinished','duplicate'])('rejects %s history and rolls back',async kind=>{const f=fixture();if(kind==='checksum')f.data.history[0].checksum='changed';if(kind==='unknown')f.data.history[0].migration_name='foreign';if(kind==='unfinished')f.data.history[0].finished_at=null as unknown as Date;if(kind==='duplicate')f.data.history.push(f.data.history[0]);await expect(verifyStripeBetaRelease(f)).rejects.toThrow('history');expect(f.query.mock.calls.at(-1)?.[0]).toBe('ROLLBACK');});
it('rejects missing prerequisite table',async()=>{const f=fixture();f.data.tables.pop();await expect(verifyStripeBetaRelease(f)).rejects.toThrow('tables');});
it('rejects persisted billing policy despite flags off',async()=>{const f=fixture();f.data.columns.push({table_name:'HoaServiceRequest',column_name:'stripeTestEnrollmentRequired'});f.data.count='1';await expect(verifyStripeBetaRelease(f)).rejects.toThrow('rows');});
it('rejects incomplete payment schema',async()=>{const f=fixture();f.data.tables.push({table_name:'StripeTestPayment'});await expect(verifyStripeBetaRelease(f)).rejects.toThrow('Partial');});
it('fails on DB query errors and rolls back',async()=>{const f=fixture();f.query.mockImplementation(async(sql:string)=>{if(sql.includes('_prisma_migrations'))throw new Error('unavailable');return{rows:[]};});await expect(verifyStripeBetaRelease(f)).rejects.toThrow('unavailable');expect(f.query.mock.calls.at(-1)?.[0]).toBe('ROLLBACK');});

it('rejects empty migration history despite existing application tables',async()=>{const f=fixture();f.data.history=[];await expect(verifyStripeBetaRelease(f)).rejects.toThrow('baseline');});
it('rejects missing baseline with a matching later migration',async()=>{const f=fixture();f.data.history=[{migration_name:'20261116000000_new',checksum:'def',finished_at:new Date()}];await expect(verifyStripeBetaRelease(f)).rejects.toThrow('baseline');});
it('rejects a hole after the approved baseline',async()=>{const f=fixture();f.manifest.set('20261117000000_later','ghi');f.data.history.push({migration_name:'20261117000000_later',checksum:'ghi',finished_at:new Date()});await expect(verifyStripeBetaRelease(f)).rejects.toThrow('predecessor');});
function legacyFixture(){
 const f=fixture();const names=['20260812120000_community_roles_admin_portal','20261110000000_restore_community_baseline_guards','20261110150000_baseline'];
 const checks=['144e16280d5dfbceb1eeb6b2abe7c2c9fb0f3bfe279aa67f629f4847b0ce7d6e','32ffadd28dc6a0fae2d84c42ed8fa3cb641fb4ffadafdacf5f3a689ce76f5d26','abc'];
 f.manifest=new Map(names.map((name,i)=>[name,checks[i]]));
 f.data.history=names.map((migration_name,i)=>({migration_name,checksum:i===0?'ee7511303caf5a0d051d224ff5003fa68bbc1d0112a1ccab50f658215e435389':checks[i],finished_at:new Date()}));
 const schema={format:'community-schema-v1',scopeSha256:'scope',sha256:'total',categories:Object.fromEntries(['environment','relations','enums','columns','constraints','indexes','triggers','functions'].map(key=>[key,{count:1,sha256:key,objects:[{object:key,sha256:key}]}]))};
 const historySha256=createHash('sha256').update(JSON.stringify([...f.manifest])).digest('hex');
 return {...f,collectCommunitySchema:vi.fn(async()=>structuredClone(schema)),references:[{historySha256,schema}]};
}
it('accepts only exact legacy checksum with restore and complete matching schema in same transaction',async()=>{const f=legacyFixture();expect(await verifyStripeBetaRelease(f)).toMatchObject({applied:3,pending:0});expect(f.collectCommunitySchema).toHaveBeenCalledWith(f.client);expect(f.query.mock.calls.filter(([sql])=>sql.startsWith('BEGIN'))).toHaveLength(1);expect(f.query.mock.calls.filter(([sql])=>sql==='ROLLBACK')).toHaveLength(1);});
it.each(['environment','relations','enums','columns','constraints','indexes','triggers','functions'])('rejects drift in %s',async key=>{const f=legacyFixture();f.collectCommunitySchema.mockImplementation(async()=>{const s=structuredClone(f.references[0].schema);s.categories[key].sha256='drift';return s;});await expect(verifyStripeBetaRelease(f)).rejects.toThrow('does not match');});
it('rejects wrong scope even when categories match',async()=>{const f=legacyFixture();f.collectCommunitySchema.mockImplementation(async()=>({...f.references[0].schema,scopeSha256:'wrong'}));await expect(verifyStripeBetaRelease(f)).rejects.toThrow('does not match');});
it('rejects an unrelated historical checksum',async()=>{const f=legacyFixture();f.data.history[0].checksum='a'.repeat(64);await expect(verifyStripeBetaRelease(f)).rejects.toThrow('history');expect(f.collectCommunitySchema).not.toHaveBeenCalled();});
it('rejects unknown or duplicate approved reference',async()=>{const f=legacyFixture();f.references[0].historySha256='wrong';await expect(verifyStripeBetaRelease(f)).rejects.toThrow('unique approved');const g=legacyFixture();g.references.push(g.references[0]);await expect(verifyStripeBetaRelease(g)).rejects.toThrow('unique approved');});
it('requires exact restore even if manifest and history were both changed',async()=>{const f=legacyFixture();f.manifest.set(f.data.history[1].migration_name,'changed');f.data.history[1].checksum='changed';await expect(verifyStripeBetaRelease(f)).rejects.toThrow('exact restore');});
it('does not load legacy collector for fully canonical histories',async()=>{const f=legacyFixture();f.data.history[0].checksum=f.manifest.get(f.data.history[0].migration_name)!;await verifyStripeBetaRelease(f);expect(f.collectCommunitySchema).not.toHaveBeenCalled();});
it('rolls back when schema collection fails',async()=>{const f=legacyFixture();f.collectCommunitySchema.mockRejectedValue(new Error('catalog unavailable'));await expect(verifyStripeBetaRelease(f)).rejects.toThrow('catalog unavailable');expect(f.query.mock.calls.at(-1)?.[0]).toBe('ROLLBACK');});
const sandboxEnv={VERIFY_STRIPE_BETA_RELEASE:'1',STRIPE_BETA_RELEASE_MODE:'sandbox',STRIPE_SECRET_KEY:'sk_test_synthetic',NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY:'pk_test_synthetic',STRIPE_WEBHOOK_SECRET:'whsec_synthetic',STRIPE_CONNECT_WEBHOOK_SECRET:'whsec_connectsynthetic',STRIPE_TEST_APP_URL:'https://bundleen.com',STRIPE_TEST_CONNECT:'1',STRIPE_TEST_CARD_SETUP:'1',STRIPE_TEST_PAYMENTS:'1',STRIPE_TEST_TRANSFERS:'1',STRIPE_TEST_REFUNDS:'1',STRIPE_TEST_WEBHOOK_INTAKE:'1'};
it('allows explicit complete sandbox configuration with bound enrollment rows',async()=>{const f=fixture();f.data.columns.push({table_name:'HoaServiceRequest',column_name:'stripeTestEnrollmentRequired'});f.data.count='1';expect(await verifyStripeBetaRelease({...f,env:sandboxEnv})).toMatchObject({skipped:false});expect(f.query.mock.calls.some(([sql])=>sql.includes('WHERE "stripeTestEnrollmentRequired"'))).toBe(false);});
it('allows restricted test keys in sandbox mode',async()=>{const f=fixture();await expect(verifyStripeBetaRelease({...f,env:{...sandboxEnv,STRIPE_SECRET_KEY:'rk_test_synthetic'}})).resolves.toMatchObject({skipped:false});});
it.each(['sk_live_synthetic','rk_live_synthetic','sk_test_',''])('rejects invalid secret %s',async key=>{const f=fixture();await expect(verifyStripeBetaRelease({...f,env:{...sandboxEnv,STRIPE_SECRET_KEY:key}})).rejects.toThrow('test-only');expect(f.query).not.toHaveBeenCalled();});
it.each(['NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY','STRIPE_WEBHOOK_SECRET','STRIPE_CONNECT_WEBHOOK_SECRET'])('rejects missing sandbox %s',async name=>{const f=fixture();await expect(verifyStripeBetaRelease({...f,env:{...sandboxEnv,[name]:''}})).rejects.toThrow('test-only');});
it('rejects live publishable key paired with test secret',async()=>{const f=fixture();await expect(verifyStripeBetaRelease({...f,env:{...sandboxEnv,NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY:'pk_live_synthetic'}})).rejects.toThrow('test-only');});
it.each(['https://bundleen.com/','https://bundleen.com/path','https://bundleen.com?x=1','https://bundleen.com#x','https://u:p@bundleen.com','http://bundleen.com','https://other.example'])('rejects nonexact sandbox origin %s',async origin=>{const f=fixture();await expect(verifyStripeBetaRelease({...f,env:{...sandboxEnv,STRIPE_TEST_APP_URL:origin}})).rejects.toThrow('origin');});
it.each(['STRIPE_TEST_CONNECT','STRIPE_TEST_CARD_SETUP','STRIPE_TEST_PAYMENTS','STRIPE_TEST_TRANSFERS','STRIPE_TEST_REFUNDS','STRIPE_TEST_WEBHOOK_INTAKE'])('rejects incomplete flag configuration %s',async name=>{const f=fixture();await expect(verifyStripeBetaRelease({...f,env:{...sandboxEnv,[name]:'0'}})).rejects.toThrow('flag set');});
it('rejects unknown enabled Stripe flags',async()=>{const f=fixture();await expect(verifyStripeBetaRelease({...f,env:{...sandboxEnv,STRIPE_TEST_UNKNOWN:'1'}})).rejects.toThrow('flag set');});
it('rejects unknown release mode rather than skipping checks',async()=>{const f=fixture();await expect(verifyStripeBetaRelease({...f,env:{...sandboxEnv,STRIPE_BETA_RELEASE_MODE:'live'}})).rejects.toThrow('Unknown');});
it.each(['RECURRING_PLANS','RECURRING_TEST_PAYMENTS','HOA_REVENUE_SHARE','PRODUCT_ANALYTICS_ENABLED'])('keeps %s disabled',async name=>{const f=fixture();await expect(verifyStripeBetaRelease({...f,env:{...sandboxEnv,[name]:'1'}})).rejects.toThrow('Unrelated');});
it('sandbox still enforces migration history',async()=>{const f=fixture();f.data.history[0].checksum='tampered';await expect(verifyStripeBetaRelease({...f,env:sandboxEnv})).rejects.toThrow('history');});
it('sandbox still enforces financial data guards',async()=>{const f=fixture();f.data.tables.push({table_name:'ServiceQualityClaim'});f.data.count='1';await expect(verifyStripeBetaRelease({...f,env:sandboxEnv})).rejects.toThrow('rows');});
it('sandbox still enforces legacy schema compatibility',async()=>{const f=legacyFixture();f.collectCommunitySchema.mockRejectedValue(new Error('catalog unavailable'));await expect(verifyStripeBetaRelease({...f,env:sandboxEnv})).rejects.toThrow('catalog unavailable');});
const trialEnv={VERIFY_STRIPE_BETA_RELEASE:'1',STRIPE_BETA_RELEASE_MODE:'sandbox-trial',STRIPE_SECRET_KEY:'sk_test_synthetic',STRIPE_TEST_APP_URL:'https://bundleen.com',STRIPE_TEST_CHECKOUT_TRIAL:'1'};
it('allows hosted trial without public key or webhook secrets',async()=>{const f=fixture();await expect(verifyStripeBetaRelease({...f,env:trialEnv})).resolves.toMatchObject({skipped:false});});
it.each(['STRIPE_TEST_CONNECT','STRIPE_TEST_CARD_SETUP','STRIPE_TEST_PAYMENTS','STRIPE_TEST_TRANSFERS','STRIPE_TEST_REFUNDS','STRIPE_TEST_WEBHOOK_INTAKE','STRIPE_TEST_UNKNOWN'])('trial rejects enabled %s',async name=>{const f=fixture();await expect(verifyStripeBetaRelease({...f,env:{...trialEnv,[name]:'1'}})).rejects.toThrow('only its Checkout');});
it('trial requires explicit trial flag',async()=>{const f=fixture();await expect(verifyStripeBetaRelease({...f,env:{...trialEnv,STRIPE_TEST_CHECKOUT_TRIAL:'0'}})).rejects.toThrow('only its Checkout');});
it.each(['sk_live_synthetic','rk_live_synthetic',''])('trial rejects non-test secret %s',async secret=>{const f=fixture();await expect(verifyStripeBetaRelease({...f,env:{...trialEnv,STRIPE_SECRET_KEY:secret}})).rejects.toThrow('test-only');});
it('trial rejects live publishable key if accidentally supplied',async()=>{const f=fixture();await expect(verifyStripeBetaRelease({...f,env:{...trialEnv,NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY:'pk_live_synthetic'}})).rejects.toThrow('live publishable');});
it('trial does not permit existing service billing policy',async()=>{const f=fixture();f.data.columns.push({table_name:'HoaServiceRequest',column_name:'stripeTestEnrollmentRequired'});f.data.count='1';await expect(verifyStripeBetaRelease({...f,env:trialEnv})).rejects.toThrow('rows');});
it('full sandbox may optionally include the hosted trial',async()=>{const f=fixture();await expect(verifyStripeBetaRelease({...f,env:{...sandboxEnv,STRIPE_TEST_CHECKOUT_TRIAL:'1'}})).resolves.toMatchObject({skipped:false});});
it('disabled rejects trial flag',async()=>{const f=fixture();await expect(verifyStripeBetaRelease({...f,env:{...f.env,STRIPE_TEST_CHECKOUT_TRIAL:'1'}})).rejects.toThrow('flags off');});
it('trial retains origin and unrelated program guards',async()=>{const f=fixture();await expect(verifyStripeBetaRelease({...f,env:{...trialEnv,STRIPE_TEST_APP_URL:'https://other.example'}})).rejects.toThrow('origin');await expect(verifyStripeBetaRelease({...f,env:{...trialEnv,PRODUCT_ANALYTICS_ENABLED:'1'}})).rejects.toThrow('Unrelated');});

const boardAdditions=['20261110190000_vendor_sourcing','20261111040000_board_review','20261128000000_restore_vendor_ladder_bid_guards'];
const main68Hash='7a092b65bbf77ce6a17023144c4ca7ccf167721bb35332e77360326a83ee8d87';
const board71Hash='ce08106e1458374c5a53dda19cbf73abbf56d489f3b8460696167af264a34235';
async function boardTransitionFixture(legacy=true){
 const f=fixture();
 // Preserve the exact historical68→71 transition fixture as new migrations land.
 f.manifest=new Map([...await migrationManifest(new URL('../prisma/migrations',import.meta.url).pathname)].filter(([name])=>name<='20261128000000_restore_vendor_ladder_bid_guards'));
 const refs=JSON.parse(await readFile(new URL('../scripts/community-schema-references.json',import.meta.url),'utf8'));
 f.data.history=[...f.manifest].filter(([name])=>!boardAdditions.includes(name)).map(([migration_name,checksum])=>({migration_name,checksum:legacy&&migration_name==='20260812120000_community_roles_admin_portal'?'ee7511303caf5a0d051d224ff5003fa68bbc1d0112a1ccab50f658215e435389':checksum,finished_at:new Date()}));
 const schema=refs.find((r:{historySha256:string})=>r.historySha256===main68Hash)?.schema;
 return {...f,references:refs,collectCommunitySchema:vi.fn(async()=>structuredClone(schema))};
}
it.each([true,false])('permits only exact approved main68 to repaired71 and verifies current catalog even canonical history:legacy=%s',async legacy=>{
 const f=await boardTransitionFixture(legacy);
 expect(await verifyStripeBetaRelease(f)).toEqual({skipped:false,applied:68,pending:3,transition:'board-vendor-68-to-71'});
 expect(f.collectCommunitySchema).toHaveBeenCalledOnce();
 expect(f.query.mock.calls.filter(([sql])=>sql.startsWith('BEGIN'))).toHaveLength(1);
 expect(f.query.mock.calls.at(-1)?.[0]).toBe('ROLLBACK');
});
it.each(boardAdditions)('rejects a modified transition migration %s',async name=>{
 const f=await boardTransitionFixture();f.manifest.set(name,'a'.repeat(64));
 await expect(verifyStripeBetaRelease(f)).rejects.toThrow('missing predecessor');expect(f.collectCommunitySchema).not.toHaveBeenCalled();
});
it('rejects an unrelated pending migration instead of extending the transition automatically',async()=>{
 const f=await boardTransitionFixture();f.manifest.set('20261129000000_unreviewed','b'.repeat(64));
 await expect(verifyStripeBetaRelease(f)).rejects.toThrow('missing predecessor');
});
it('rejects the same history count with a different applied set',async()=>{
 const f=await boardTransitionFixture();f.data.history.pop();
 f.data.history.push({migration_name:boardAdditions[0],checksum:f.manifest.get(boardAdditions[0])!,finished_at:new Date()});
 await expect(verifyStripeBetaRelease(f)).rejects.toThrow('missing predecessor');
});
it('rejects partially applied transitions for explicit review instead of guessing recovery',async()=>{
 const f=await boardTransitionFixture();f.data.history.push({migration_name:boardAdditions[0],checksum:f.manifest.get(boardAdditions[0])!,finished_at:new Date()});
 await expect(verifyStripeBetaRelease(f)).rejects.toThrow('missing predecessor');
});
it.each(['missing','duplicate','scope'])('requires a unique reviewed repaired71 reference:%s',async kind=>{
 const f=await boardTransitionFixture();const target=f.references.find((r:{historySha256:string})=>r.historySha256===board71Hash);
 if(kind==='missing')f.references=f.references.filter((r:{historySha256:string})=>r.historySha256!==board71Hash);
 if(kind==='duplicate')f.references.push(structuredClone(target));
 if(kind==='scope')target.schema.scopeSha256='a'.repeat(64);
 await expect(verifyStripeBetaRelease(f)).rejects.toThrow('approved repaired schema reference');
});
it('retains exact legacy checksum rejection during the transition',async()=>{
 const f=await boardTransitionFixture();f.data.history.find(r=>r.migration_name==='20260812120000_community_roles_admin_portal')!.checksum='a'.repeat(64);
 await expect(verifyStripeBetaRelease(f)).rejects.toThrow('history');expect(f.collectCommunitySchema).not.toHaveBeenCalled();
});
it('retains current-schema validation before accepting a transition',async()=>{
 const f=await boardTransitionFixture(false);const schema=structuredClone(f.references.find((r:{historySha256:string})=>r.historySha256===main68Hash).schema);
 schema.categories.triggers.sha256='a'.repeat(64);f.collectCommunitySchema.mockResolvedValue(schema);
 await expect(verifyStripeBetaRelease(f)).rejects.toThrow('does not match');expect(f.query.mock.calls.at(-1)?.[0]).toBe('ROLLBACK');
});
it('retains service financial-data guards in sandbox-trial transition mode',async()=>{
 const f=await boardTransitionFixture();f.data.columns.push({table_name:'HoaServiceRequest',column_name:'stripeTestEnrollmentRequired'});f.data.count='1';
 await expect(verifyStripeBetaRelease({...f,env:trialEnv})).rejects.toThrow('rows');
});
it.each([true,false])('validates the repaired71 catalog after all migrations even canonical history:legacy=%s',async legacy=>{
 const f=await boardTransitionFixture(legacy);
 f.data.history=[...f.manifest].map(([migration_name,checksum])=>({migration_name,checksum:legacy&&migration_name==='20260812120000_community_roles_admin_portal'?'ee7511303caf5a0d051d224ff5003fa68bbc1d0112a1ccab50f658215e435389':checksum,finished_at:new Date()}));
 f.collectCommunitySchema.mockResolvedValue(structuredClone(f.references.find((r:{historySha256:string})=>r.historySha256===board71Hash).schema));
 expect(await verifyStripeBetaRelease(f)).toEqual({skipped:false,applied:71,pending:0});
 expect(f.collectCommunitySchema).toHaveBeenCalledOnce();
});
it('rejects the pre-repair catalog after migration history claims full repaired71',async()=>{
 const f=await boardTransitionFixture(false);
 f.data.history=[...f.manifest].map(([migration_name,checksum])=>({migration_name,checksum,finished_at:new Date()}));
 await expect(verifyStripeBetaRelease(f)).rejects.toThrow('does not match');
});

const finite72Hash='e77114048c67c0d6ec3eb89d4de153c92f04b4bf29b96b14b85df8d0bc73c11b';
const finiteRedoMigration='20261128010000_finite_quality_redo_sequence';
async function finiteRedoReleaseFixture(applied:71|72){
 const f=await boardTransitionFixture();
 // Historical release72 fixture remains pinned while later migrations append.
 f.manifest=new Map([...await migrationManifest(new URL('../prisma/migrations',import.meta.url).pathname)].filter(([name])=>name<=finiteRedoMigration));
 const digest=createHash('sha256').update(JSON.stringify([...f.manifest].sort(([a],[b])=>a<b?-1:a>b?1:0))).digest('hex');
 expect(digest).toBe(finite72Hash);
 f.data.history=[...f.manifest].filter(([name])=>applied===72||name!==finiteRedoMigration).map(([migration_name,checksum])=>({migration_name,checksum:migration_name==='20260812120000_community_roles_admin_portal'?'ee7511303caf5a0d051d224ff5003fa68bbc1d0112a1ccab50f658215e435389':checksum,finished_at:new Date()}));
 const schema=f.references.find((r:{historySha256:string})=>r.historySha256===(applied===71?board71Hash:finite72Hash))?.schema;
 expect(schema).toBeDefined();
 f.collectCommunitySchema.mockResolvedValue(structuredClone(schema));
 return f;
}
it.each([71,72] as const)('accepts exact legacy%d catalog for append-only finite redo release without a gap exception',async applied=>{
 const f=await finiteRedoReleaseFixture(applied);
 expect(await verifyStripeBetaRelease(f)).toEqual({skipped:false,applied,pending:72-applied});
 expect(f.collectCommunitySchema).toHaveBeenCalledExactlyOnceWith(f.client);
 expect(f.query.mock.calls[0][0]).toBe('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
 expect(f.query.mock.calls.at(-1)?.[0]).toBe('ROLLBACK');
});
it('rejects fully applied legacy72 without its exact reviewed catalog reference',async()=>{
 const f=await finiteRedoReleaseFixture(72);
 f.references=f.references.filter((r:{historySha256:string})=>r.historySha256!==finite72Hash);
 await expect(verifyStripeBetaRelease(f)).rejects.toThrow('No unique approved schema reference');
 expect(f.collectCommunitySchema).not.toHaveBeenCalled();
 expect(f.query.mock.calls.at(-1)?.[0]).toBe('ROLLBACK');
});
it.each([71,72] as const)('rejects scoped schema drift before/after finite redo migration:legacy%d',async applied=>{
 const f=await finiteRedoReleaseFixture(applied);
 const schema=structuredClone(f.references.find((r:{historySha256:string})=>r.historySha256===(applied===71?board71Hash:finite72Hash)).schema);
 schema.categories.functions.sha256='0'.repeat(64);
 f.collectCommunitySchema.mockResolvedValue(schema);
 await expect(verifyStripeBetaRelease(f)).rejects.toThrow('Legacy community schema does not match approved reference');
 expect(f.query.mock.calls.at(-1)?.[0]).toBe('ROLLBACK');
});
it('rejects checksum drift in the additive finite redo migration before catalog access',async()=>{
 const f=await finiteRedoReleaseFixture(72);
 f.data.history.find(row=>row.migration_name===finiteRedoMigration)!.checksum='0'.repeat(64);
 await expect(verifyStripeBetaRelease(f)).rejects.toThrow('history');expect(f.collectCommunitySchema).not.toHaveBeenCalled();
});

// #137 fee-on-top migration: pending after the Chatty release80 catalog.
const feeOnTopMigration='20261207000000_fee_on_top_charges';
const combined79Hash='8861c2c52c3c1cc3e699a4a84f4fb15e0218282a5ca94a26cef95b4619f16368';
async function combinedReleaseFixture(applied:72|79,legacy=true){
 const f=await finiteRedoReleaseFixture(72);
 f.manifest=await migrationManifest(new URL('../prisma/migrations',import.meta.url).pathname);
 for(const name of serviceTemplateMigrations)f.manifest.delete(name);
 f.manifest.delete('20261205000000_chatty_public_workspace');
 f.manifest.delete(feeOnTopMigration);
 expect(f.manifest.size).toBe(79);
 expect(createHash('sha256').update(JSON.stringify([...f.manifest].sort(([a],[b])=>a<b?-1:a>b?1:0))).digest('hex')).toBe(combined79Hash);
 if(applied===79)f.data.history=[...f.manifest].map(([migration_name,checksum])=>({migration_name,checksum:legacy&&migration_name==='20260812120000_community_roles_admin_portal'?'ee7511303caf5a0d051d224ff5003fa68bbc1d0112a1ccab50f658215e435389':checksum,finished_at:new Date()}));
 f.collectCommunitySchema.mockResolvedValue(structuredClone(f.references.find((r:{historySha256:string})=>r.historySha256===(applied===72?finite72Hash:combined79Hash))?.schema));
 return f;
}
it('accepts only the reviewed applied72 catalog before seven append-only migrations',async()=>{
 const f=await combinedReleaseFixture(72);expect(await verifyStripeBetaRelease(f)).toEqual({skipped:false,applied:72,pending:7});expect(f.collectCommunitySchema).toHaveBeenCalledOnce();
});
it.each([true,false])('requires the exact79 scoped catalog after migration for legacy=%s',async legacy=>{
 const f=await combinedReleaseFixture(79,legacy);expect(await verifyStripeBetaRelease(f)).toEqual({skipped:false,applied:79,pending:0});expect(f.collectCommunitySchema).toHaveBeenCalledOnce();
});
it.each(['missing','duplicate','wrong-catalog','drift'] as const)('rejects %s exact79 reference or actual catalog',async kind=>{
 const f=await combinedReleaseFixture(79,false);const target=f.references.find((r:{historySha256:string})=>r.historySha256===combined79Hash);
 if(kind==='missing')f.references=f.references.filter((r:{historySha256:string})=>r.historySha256!==combined79Hash);
 if(kind==='duplicate')f.references.push(structuredClone(target));
 if(kind==='wrong-catalog')f.collectCommunitySchema.mockResolvedValue(structuredClone(f.references.find((r:{historySha256:string})=>r.historySha256===main68Hash).schema));
 if(kind==='drift'){const schema=structuredClone(target.schema);schema.categories.columns.sha256='drift';f.collectCommunitySchema.mockResolvedValue(schema);}
 await expect(verifyStripeBetaRelease(f)).rejects.toThrow(kind==='missing'||kind==='duplicate'?'unique approved':'does not match');
});
it('rejects a changed referral migration checksum before postflight catalog access',async()=>{
 const f=await combinedReleaseFixture(79);f.data.history.find((r:{migration_name:string})=>r.migration_name==='20261129010000_neighbor_referral_ledger')!.checksum='0'.repeat(64);
 await expect(verifyStripeBetaRelease(f)).rejects.toThrow('incompatible');expect(f.collectCommunitySchema).not.toHaveBeenCalled();
});

it('pins release79 catalog generation to the already approved release72 PostgreSQL environment',async()=>{
 const refs=JSON.parse(await readFile(new URL('../scripts/community-schema-references.json',import.meta.url),'utf8'));
 const source=refs.find((r:{historySha256:string})=>r.historySha256===finite72Hash);
 const target=refs.find((r:{historySha256:string})=>r.historySha256===combined79Hash);
 // A fresh schema from another PostgreSQL major/locale is not a production reference.
 expect(target.schema.categories.environment).toEqual(source.schema.categories.environment);
 expect(target.schema.scopeSha256).toBe(source.schema.scopeSha256);
});

it.each([false,true])('checks the exact scoped catalog before and after the Chatty upgrade (applied=%s)',async applied=>{
 const f=await combinedReleaseFixture(79,false);
 f.manifest=await migrationManifest(new URL('../prisma/migrations',import.meta.url).pathname);
 for(const name of serviceTemplateMigrations)f.manifest.delete(name);
 f.manifest.delete(feeOnTopMigration);
 const name='20261205000000_chatty_public_workspace';
 if(applied)f.data.history.push({migration_name:name,checksum:f.manifest.get(name)!,finished_at:new Date()});
 expect(await verifyStripeBetaRelease(f)).toEqual({skipped:false,applied:applied?80:79,pending:applied?0:1});
 expect(f.collectCommunitySchema).toHaveBeenCalledOnce();
 f.collectCommunitySchema.mockResolvedValue(null);
 await expect(verifyStripeBetaRelease(f)).rejects.toThrow('does not match');
});

it.each([false,true])('handles the #137 fee-on-top migration after the Chatty release (applied=%s)',async applied=>{
 const f=await combinedReleaseFixture(79,false);
 f.manifest=await migrationManifest(new URL('../prisma/migrations',import.meta.url).pathname);
 for(const name of serviceTemplateMigrations)f.manifest.delete(name);
 for(const name of ['20261205000000_chatty_public_workspace',...(applied?[feeOnTopMigration]:[])])f.data.history.push({migration_name:name,checksum:f.manifest.get(name)!,finished_at:new Date()});
 expect(await verifyStripeBetaRelease(f)).toEqual({skipped:false,applied:applied?81:80,pending:applied?0:1});
});
const fee81Hash='1eb3592768a5b52934721fc2b719bce918d63561dfdc1ebb34791439bfbddf14';
async function fee81Fixture(){
 const f=await combinedReleaseFixture(79,true);
 f.manifest=await migrationManifest(new URL('../prisma/migrations',import.meta.url).pathname);
 for(const name of serviceTemplateMigrations)f.manifest.delete(name);
 for(const name of ['20261205000000_chatty_public_workspace',feeOnTopMigration])f.data.history.push({migration_name:name,checksum:f.manifest.get(name)!,finished_at:new Date()});
 f.collectCommunitySchema.mockResolvedValue(structuredClone(f.references.find((r:{historySha256:string})=>r.historySha256===fee81Hash)?.schema));
 return f;
}
it('accepts the independently rehearsed release81 catalog for legacy history',async()=>{
 const f=await fee81Fixture();
 expect(await verifyStripeBetaRelease(f)).toEqual({skipped:false,applied:81,pending:0});
 expect(f.collectCommunitySchema).toHaveBeenCalledOnce();
});
it.each(['missing','duplicate','drift'] as const)('rejects %s release81 reference or actual catalog',async kind=>{
 const f=await fee81Fixture();const target=f.references.find((r:{historySha256:string})=>r.historySha256===fee81Hash);
 if(kind==='missing')f.references=f.references.filter((r:{historySha256:string})=>r!==target);
 if(kind==='duplicate')f.references.push(structuredClone(target));
 if(kind==='drift')f.collectCommunitySchema.mockResolvedValue({...target.schema,sha256:'0'.repeat(64)});
 await expect(verifyStripeBetaRelease(f)).rejects.toThrow(kind==='drift'?'does not match':'No unique approved schema reference');
});

async function serviceTemplateReleaseFixture(applied:boolean){
 const f=await fee81Fixture();
 f.manifest=await migrationManifest(new URL('../prisma/migrations',import.meta.url).pathname);
 if(applied){
  for(const name of serviceTemplateMigrations)f.data.history.push({migration_name:name,checksum:f.manifest.get(name)!,finished_at:new Date()});
  const hash=createHash('sha256').update(JSON.stringify([...f.manifest].sort(([a],[b])=>a<b?-1:a>b?1:0))).digest('hex');
  f.collectCommunitySchema.mockResolvedValue(structuredClone(f.references.find((r:{historySha256:string})=>r.historySha256===hash)?.schema));
 }
 return f;
}
it.each([false,true])('accepts reviewed template boundary before/after upgrade (applied=%s)',async applied=>{
 const f=await serviceTemplateReleaseFixture(applied);
 expect(await verifyStripeBetaRelease(f)).toEqual({skipped:false,applied:applied?81+serviceTemplateMigrations.length:81,pending:applied?0:serviceTemplateMigrations.length});
 expect(f.collectCommunitySchema).toHaveBeenCalledOnce();
});
it.each(['missing','duplicate','drift'] as const)('rejects %s current template reference or actual catalog',async kind=>{
 const f=await serviceTemplateReleaseFixture(true);
 const hash=createHash('sha256').update(JSON.stringify([...f.manifest].sort(([a],[b])=>a<b?-1:a>b?1:0))).digest('hex');
 const target=f.references.find((r:{historySha256:string})=>r.historySha256===hash);
 if(kind==='missing')f.references=f.references.filter((r:{historySha256:string})=>r!==target);
 if(kind==='duplicate')f.references.push(structuredClone(target));
 if(kind==='drift')f.collectCommunitySchema.mockResolvedValue({...target.schema,sha256:'0'.repeat(64)});
 await expect(verifyStripeBetaRelease(f)).rejects.toThrow(kind==='drift'?'does not match':'No unique approved schema reference');
});

it('database-only release verifies catalog with no beta flag or Stripe credentials', async () => {
 const f=legacyFixture();
 expect(await verifyStripeBetaRelease({...f, env:{STRIPE_MODE:'live',STRIPE_PAYMENTS_ENABLED:'0'},databaseOnly:true})).toMatchObject({skipped:false,applied:3,pending:0});
 expect(f.collectCommunitySchema).toHaveBeenCalledWith(f.client);
 expect(f.query.mock.calls.at(-1)?.[0]).toBe('ROLLBACK');
});
it('database-only release retains historical sandbox enrollment policy', async () => {
 const f=legacyFixture();
 f.data.columns.push({table_name:'HoaServiceRequest',column_name:'stripeTestEnrollmentRequired'});
 f.data.count='1';
 await expect(verifyStripeBetaRelease({...f,env:{},databaseOnly:true})).resolves.toMatchObject({skipped:false});
 expect(f.query.mock.calls.some(([sql])=>sql.includes('WHERE "stripeTestEnrollmentRequired"'))).toBe(false);
});
it('database-only release rejects catalog drift even with beta verification off', async () => {
 const f=legacyFixture();
 f.collectCommunitySchema.mockImplementation(async()=>{const s=structuredClone(f.references[0].schema);s.categories.columns.sha256='drift';return s;});
 await expect(verifyStripeBetaRelease({...f,env:{},databaseOnly:true})).rejects.toThrow('does not match');
});
