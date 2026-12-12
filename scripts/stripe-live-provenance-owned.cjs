// Run from repository root: TEST_DATABASE_URL=<owned localhost reviewlive_* URL> node scripts/stripe-live-provenance-owned.cjs
// Creates and drops its own unique database; never changes the supplied database. No processor calls.
const {Client}=require(require.resolve('pg',{paths:[process.cwd()]}));
const fs=require('fs'), assert=require('assert/strict');
const root=process.cwd();
const target=new URL(process.env.TEST_DATABASE_URL || 'postgresql://invalid');
if(target.hostname!=='127.0.0.1' || !/^\/reviewlive_[a-zA-Z0-9_]+$/.test(target.pathname)) throw Error('TEST_DATABASE_URL must target an owned reviewlive_* database on 127.0.0.1');
const name='reviewlive_behavior_'+require('crypto').randomUUID().replaceAll('-','');
const admin=new Client({connectionString:target.href});let db;let passes=0;let created=false;
async function insert(t,data){const cols=(await db.query('SELECT column_name FROM information_schema.columns WHERE table_schema=\'public\' AND table_name=$1',[t])).rows.map(x=>x.column_name);if(cols.includes('updatedAt'))data.updatedAt=new Date();let k=Object.keys(data);return (await db.query(`INSERT INTO "${t}" (${k.map(x=>'"'+x+'"').join(',')}) VALUES (${k.map((_,i)=>'$'+(i+1)).join(',')}) RETURNING *`,Object.values(data))).rows[0]}
async function rejects(label,sql,args){await assert.rejects(db.query(sql,args), {code:"23514"});console.log('PASS '+label);passes++}
async function mode(t,where,args,want){let r=await db.query(`SELECT "stripeMode" FROM "${t}" WHERE ${where}`,args);assert.equal(r.rows[0].stripeMode,want);console.log('PASS '+t+' '+want+' inheritance');passes++}
(async()=>{await admin.connect();await admin.query('CREATE DATABASE '+name);created=true;target.pathname='/'+name;db=new Client({connectionString:target.href});await db.connect();const names=fs.readdirSync(root+'/prisma/migrations').filter(n=>fs.existsSync(root+'/prisma/migrations/'+n+'/migration.sql')).sort();for(const n of names.slice(0,90))await db.query(fs.readFileSync(root+'/prisma/migrations/'+n+'/migration.sql','utf8'));
await insert('User',{id:'payer',clerkUserId:'payer',email:'payer@example.invalid',fullName:'Owned payer',role:'homeowner',stripeTestCustomerId:'cus_test',stripeLiveCustomerId:'cus_live'});
await insert('User',{id:'provider',clerkUserId:'provider',email:'provider@example.invalid',fullName:'Owned provider',role:'provider'});
await insert('ProviderProfile',{id:'profile',userId:'provider',accountStatus:'active',stripeTestAccountId:'acct_test',stripeLiveAccountId:'acct_live',stripeTestPayoutStatus:'active',stripeLivePayoutStatus:'active'});
await insert('Community',{id:'community',name:'Owned fixture',type:'hoa',status:'active'});
await insert('CommunityUnit',{id:'unit',communityId:'community',label:'Owned unit'});
await insert('User',{id:'manager',clerkUserId:'manager',email:'manager@example.invalid',fullName:'Owned manager',role:'hoa_staff'});
await insert('CommunityStaffAssignment',{id:'staff',communityId:'community',userId:'manager',role:'hoa_manager',status:'active'});
const request={communityId:'community',createdByUserId:'manager',title:'Owned request',category:'cleaning',description:'Owned fixture',kind:'optional_group'};
await insert('HoaServiceRequest',{id:'historical',...request});
for(const n of names.slice(90))await db.query(fs.readFileSync(root+'/prisma/migrations/'+n+'/migration.sql','utf8'));
await mode('HoaServiceRequest','id=$1',['historical'],'test');
assert.deepEqual((await db.query('SELECT \"stripeTestCustomerId\",\"stripeLiveCustomerId\" FROM \"User\" WHERE id=\'payer\'')).rows[0],{stripeTestCustomerId:'cus_test',stripeLiveCustomerId:'cus_live'});console.log('PASS both customer identities preserved by migration');passes++;
await insert('HoaServiceRequest',{id:'live',...request,stripeMode:'live',status:'open_for_bids',biddingClosesAt:new Date('2099-01-01'),participantsLockedAt:new Date()});
await rejects('immutable request mode','UPDATE "HoaServiceRequest" SET "stripeMode"=\'live\' WHERE id=\'historical\'');
await insert('ServiceBid',{id:'bid',requestId:'live',providerUserId:'provider',amountCents:1000,pricingBasis:'total',scope:'Owned service'});
await insert('ServiceAgreement',{id:'agreement',requestId:'live',bidId:'bid',communityId:'community',providerUserId:'provider',amountCents:1000,pricingBasis:'total',scope:'Owned service',lockedHomeCount:1});
await mode('ServiceAgreement','id=$1',['agreement'],'live');
await insert('VisitBillingConsent',{agreementId:'agreement',payerUserId:'payer',unitId:'unit',termsToken:'terms',termsVersion:'v1'});
await mode('VisitBillingConsent','"agreementId"=$1',['agreement'],'live');
const card={agreementId:'agreement',payerUserId:'payer',unitId:'unit',customerId:'cus_test',paymentMethodId:'pm_live',setupIntentId:'seti_live',brand:'visa',last4:'4242'};
await assert.rejects(insert('StripeTestCard',card), {code:'23514'});console.log('PASS rejects test customer on live card');passes++;
await insert('StripeTestCard',{...card,customerId:'cus_live'});await mode('StripeTestCard','"agreementId"=$1',['agreement'],'live');
await insert('ServiceOccurrence',{id:'occurrence',agreementId:'agreement',sequence:1,serviceDate:new Date()});
await insert('ServiceVisit',{id:'visit',occurrenceId:'occurrence',unitId:'unit',billingPayerUserId:'payer',allocatedVisitCents:1000});
await db.query('UPDATE "ServiceVisit" SET status=\'completed\',"completedAt"=clock_timestamp() WHERE id=\'visit\'');
const payment={visitId:'visit',requestId:'live',agreementId:'agreement',communityId:'community',residentUserId:'payer',providerUserId:'provider',unitId:'unit',customerId:'cus_live',paymentMethodId:'pm_live',providerAccountId:'acct_live',termsToken:'terms',amountCents:1200,platformFeeCents:200,providerAmountCents:1000,hoaRevenueShareBps:0,currency:'usd'};
await assert.rejects(insert('StripeTestPayment',{...payment,customerId:'cus_test'}), {code:'23514'});console.log('PASS rejects test customer on live payment');passes++;
await assert.rejects(insert('StripeTestPayment',{...payment,providerAccountId:'acct_test'}), {code:'23514'});console.log('PASS rejects test provider on live payment');passes++;
await assert.rejects(insert('StripeTestPayment',{...payment,requestId:'historical'}), {code:'23514'});console.log('PASS mixed request/agreement parent modes rejected');passes++;
await insert('StripeTestPayment',payment);await mode('StripeTestPayment','"visitId"=$1',['visit'],'live');
await db.query('UPDATE "StripeTestPayment" SET status=\'succeeded\',"stripePaymentIntentId"=\'pi_live\',"stripeChargeId"=\'ch_live\' WHERE "visitId"=\'visit\'');
assert.equal((await db.query('SELECT count(*)::int n FROM "HoaShareEntry" WHERE "paymentVisitId"=\'visit\'')).rows[0].n,0);console.log('PASS live HOA accrual suppressed');passes++;
await insert('StripeTestRefund',{id:'refund',visitId:'visit',actorUserId:'payer',reason:'requested_by_customer',amountCents:1200,refundedBeforeCents:0,cumulativeRefundCents:1200,reversedBeforeCents:0,reversalCents:0,chargeId:'ch_live'});await mode('StripeTestRefund','id=$1',['refund'],'live');
for(const [table,key,id]of [['ServiceAgreement','id','agreement'],['VisitBillingConsent','agreementId','agreement'],['StripeTestCard','agreementId','agreement'],['StripeTestPayment','visitId','visit'],['StripeTestRefund','id','refund']])await rejects(table+' immutable mode',`UPDATE "${table}" SET "stripeMode"='test' WHERE "${key}"=$1`,[id]);
console.log(JSON.stringify({database:name,passes,migrations:names.length}));
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await db?.end();if(created)await admin.query('DROP DATABASE '+name);await admin.end()});
