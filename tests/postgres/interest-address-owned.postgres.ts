import {it,expect,vi} from 'vitest';
import {PrismaPg} from '@prisma/adapter-pg';
import {PrismaClient} from '@/generated/prisma/client';
const state=vi.hoisted(()=>({client:null as any,reads:0,release:null as any}));
vi.mock('@/lib/server/db',()=>({db:new Proxy({},{get(_,key){const c=state.client;if(key==='$transaction')return (fn:any)=>c.$transaction(async(tx:any)=>fn(new Proxy(tx,{get(t,k){if(k!=='communityAddressRequest')return t[k];return {...t[k],findFirst:async(args:any)=>{const r=await t[k].findFirst(args);state.reads++;if(state.reads===2)state.release();else await new Promise(resolve=>{state.release=resolve});return r}}}})));return typeof c[key]==='function'?c[key].bind(c):c[key]}})}));
import {decideAddressRequest} from '@/lib/server/community-address-requests';
it('allows only one concurrent decision against real PostgreSQL',async()=>{
 const db=state.client=new PrismaClient({adapter:new PrismaPg({connectionString:process.env.DATABASE_URL})});
 const actor=await db.user.create({data:{clerkUserId:crypto.randomUUID(),email:crypto.randomUUID()+'@example.invalid',fullName:'Owned reviewer'}});
 const community=await db.community.create({data:{name:'Owned race',type:'hoa'}});
 const request=await db.communityAddressRequest.create({data:{communityId:community.id,addressKey:'12 oak st',addressLine1:'12 Oak St',locality:'Irvine',region:'CA',postalCode:'99998',formattedAddress:'12 Oak St, Irvine CA',latitude:33,longitude:-117}});
 const results=await Promise.allSettled([decideAddressRequest(actor,community.id,request.id,'approve','https://bundleen.test/'),decideAddressRequest(actor,community.id,request.id,'decline','https://bundleen.test/')]);

 expect(results.filter(r=>r.status==='fulfilled')).toHaveLength(1);
 const winner = results.find(r => r.status === 'fulfilled');
 if (winner?.status !== 'fulfilled') throw new Error('No winning decision');
 const saved = await db.communityAddressRequest.findUniqueOrThrow({where:{id:request.id}});
 expect(saved.status).toBe(winner.value.status);
 expect(saved.unitId).toBe(winner.value.unitId);
 expect(await db.communityUnit.count({where:{communityId:community.id}})).toBe(winner.value.status === 'approved' ? 1 : 0);
 await db.$disconnect();
});
import {submitVisitorInterest} from '@/lib/server/service-interest';
it('does not let an unverified repeat signup redirect an existing subscriber',async()=>{
 const db=state.client=new PrismaClient({adapter:new PrismaPg({connectionString:process.env.DATABASE_URL})});
 try {
  const email=crypto.randomUUID()+'@example.invalid';
  await submitVisitorInterest({serviceKey:'review-coming-soon',email,addressLine1:'12 Original St',postalCode:'99997'});
  const before=await db.serviceInterest.findUniqueOrThrow({where:{serviceKey_email:{serviceKey:'review-coming-soon',email}}});
  await submitVisitorInterest({serviceKey:'review-coming-soon',email,addressLine1:'99 Attacker St',postalCode:'99996'});
  const after=await db.serviceInterest.findUniqueOrThrow({where:{serviceKey_email:{serviceKey:'review-coming-soon',email}}});
  expect(after).toEqual(before);
 } finally { await db.$disconnect(); }
});
it('matches imported apartment labels for visitor interest',async()=>{
 const db=state.client=new PrismaClient({adapter:new PrismaPg({connectionString:process.env.DATABASE_URL})});
 const visitorEmail=crypto.randomUUID()+'@example.invalid';
 const community=await db.community.create({data:{name:'Owned apartment',type:'hoa'}});
 const unit=await db.communityUnit.create({data:{communityId:community.id,label:community.id+' Oak St, Unit 4',addressLine1:community.id+' Oak St',postalCode:'99998'}});
 await submitVisitorInterest({serviceKey:'review-coming-soon',email:visitorEmail,addressLine1:community.id+' Oak Street Apt 4',postalCode:'99998'});
 const actual=await db.serviceInterest.findUnique({where:{serviceKey_email:{serviceKey:'review-coming-soon',email:visitorEmail}}});

 expect(actual?.unitId).toBe(unit.id);
 await db.$disconnect();
});
