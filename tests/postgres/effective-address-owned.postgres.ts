import { afterAll, afterEach, beforeEach, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";

const geocoder = vi.hoisted(() => ({ location: {} as Record<string, unknown> }));
vi.mock("@/lib/server/address-verification", () => ({
  AddressAmbiguousError: class extends Error {},
  resolveForStorage: async () => geocoder.location,
}));
import { db } from "@/lib/server/db";
import { submitAddressRequest, submitJoinRequest, decideAddressRequest } from "@/lib/server/community-address-requests";
import { submitVisitorInterest } from "@/lib/server/service-interest";
import { addressMatchKey } from "@/lib/address-match";

const boundary = {type:"Polygon",coordinates:[[[-117.75,33.68],[-117.74,33.68],[-117.74,33.69],[-117.75,33.69],[-117.75,33.68]]]};
let communities: string[] = [];
let actorId: string;
let street: string;
async function community(type: "hoa" | "neighborhood" = "hoa", postalCode = "92618") {
  const row = await db.community.create({data:{name:"Owned address review",type,boundary,centerLatitude:33.685,centerLongitude:-117.745,radiusMiles:type === "neighborhood" ? 1 : null,
    ...(type === "hoa" ? {hoaProfile:{create:{legalName:"Owned HOA",addressLine1:street,locality:"Irvine",region:"CA",postalCode,totalHomes:2}}} : {})}});
  communities.push(row.id);
  return row;
}
const input = () => ({addressLine1:street,unit:"4",locality:"Irvine",region:"CA",postalCode:"92618",email:null});

beforeEach(async () => {
  street = `12 ${randomUUID()} Oak St`;
  actorId = (await db.user.create({data:{clerkUserId:randomUUID(),email:`${randomUUID()}@example.invalid`,fullName:"Owned reviewer"}})).id;
  geocoder.location = {addressLine1:street,locality:"Irvine",region:"CA",postalCode:"92618",formattedAddress:street,latitude:33.685,longitude:-117.745};
});
afterEach(async () => {
  await db.community.deleteMany({where:{id:{in:communities}}});
  await db.user.delete({where:{id:actorId}});
  communities = [];
});
afterAll(async () => {await db.$disconnect();});

it("recognizes an inherited apartment at intake and reuses a home added after intake", async () => {
  const hoa = await community();
  expect(await submitAddressRequest(input(),null)).toEqual({status:"requested"});
  const request = await db.communityAddressRequest.findUniqueOrThrow({where:{communityId_addressKey:{communityId:hoa.id,addressKey:addressMatchKey(street,"4")!}}});
  const unit = await db.communityUnit.create({data:{communityId:hoa.id,label:"Unit 4"}});
  expect(await submitAddressRequest(input(),null)).toEqual({status:"on_file"});
  expect(await decideAddressRequest({id:actorId,email:"reviewer@example.invalid"},hoa.id,request.id,"approve","https://bundleen.test/")).toEqual({status:"approved",unitId:unit.id,invitedEmail:null});
  expect(await db.communityUnit.count({where:{communityId:hoa.id}})).toBe(1);
});
it.each([["92618","92618-1234"],["92618-1234","92618"]])("matches inherited visitor ZIP stored %s input %s",async(stored,submitted)=>{
  const hoa = await community("hoa",stored);
  const unit = await db.communityUnit.create({data:{communityId:hoa.id,label:"Unit 4"}});
  const email = `${randomUUID()}@example.invalid`;
  await submitVisitorInterest({serviceKey:"pet_waste",email,addressLine1:`${street} Apt 4`,postalCode:submitted});
  const saved = await db.serviceInterest.findUniqueOrThrow({where:{serviceKey_email:{serviceKey:"pet_waste",email}}});
  expect(saved.unitId).toBe(unit.id);
  expect(saved.postalCode).toBe(submitted);
});
it("finds a listed HOA home inside overlapping boundaries without assigning the older neighborhood",async()=>{
  const older = await community("neighborhood");
  const hoa = await community();
  await db.communityUnit.create({data:{communityId:hoa.id,label:"Unit 4"}});
  expect(await submitAddressRequest(input(),null)).toEqual({status:"on_file"});
  expect(await db.communityAddressRequest.count({where:{communityId:{in:[older.id,hoa.id]}}})).toBe(0);
});
it("refuses overlap with no inventory match and duplicate effective inventory matches",async()=>{
  const first = await community();
  const second = await community();
  await expect(submitAddressRequest(input(),null)).rejects.toMatchObject({status:409});
  for(const hoa of [first,second]) await db.communityUnit.create({data:{communityId:hoa.id,label:"Unit 4"}});
  await expect(submitAddressRequest(input(),null)).rejects.toMatchObject({status:409});
  expect(await db.communityAddressRequest.count({where:{communityId:{in:[first.id,second.id]}}})).toBe(0);
});

it("keeps the first email on a waiting join request, and reopens it once decided (#146)",async()=>{
  vi.stubEnv("PUBLIC_REQUEST_SHARING","1");
  const hoa = await community();
  const token = randomUUID().replaceAll("-","");
  await db.communityPublicShare.create({data:{communityId:hoa.id,token}});
  const ask = (email:string)=>submitJoinRequest({...input(),email,communityToken:token});
  const saved = ()=>db.communityAddressRequest.findFirstOrThrow({where:{communityId:hoa.id}});
  expect(await ask("first@example.invalid")).toEqual({status:"requested"});
  expect(await ask("first@example.invalid")).toEqual({status:"requested"});
  await expect(ask("other@example.invalid")).rejects.toMatchObject({status:409});
  expect(await saved()).toMatchObject({email:"first@example.invalid",status:"pending"});
  await decideAddressRequest({id:actorId,email:"reviewer@example.invalid"},hoa.id,(await saved()).id,"decline","https://bundleen.test/");
  expect(await ask("other@example.invalid")).toEqual({status:"requested"});
  expect(await saved()).toMatchObject({email:"other@example.invalid",status:"pending",reviewedByUserId:null});
  expect(await db.communityAddressRequest.count({where:{communityId:hoa.id}})).toBe(1);
  vi.unstubAllEnvs();
});
