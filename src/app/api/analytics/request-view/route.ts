import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeRequest } from "@/lib/server/auth";
import { readJsonBody } from "@/lib/server/profile";
import { guardHoaMutation, guardFailureResponse } from "@/lib/server/auth-guard";
import { db } from "@/lib/server/db";
import { analyticsConfig, captureProductEvent } from "@/lib/server/product-analytics";
export const runtime = "nodejs";
const schema=z.object({requestId:z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/)}).strict();
const headers={"Cache-Control":"private, no-store"};
export async function POST(request:Request){
 if(request.headers.get("origin")!==new URL(request.url).origin)return NextResponse.json({error:"Invalid origin"},{status:403,headers});
 const gate=await authorizeRequest(["homeowner"]);if(!gate.ok)return gate.response;
 if(!analyticsConfig())return new NextResponse(null,{status:204,headers});
 const failure=await guardHoaMutation(`analytics-view:${gate.user.id}`);if(failure)return guardFailureResponse(failure);
 const body=await readJsonBody(request,1024);if(!body.ok)return body.response;
 const parsed=schema.safeParse(body.value);if(!parsed.success)return NextResponse.json({error:"Invalid observation"},{status:400,headers});
 const observed=await db.hoaServiceRequest.findFirst({where:{id:parsed.data.requestId,status:{not:"draft"},community:{type:"hoa",status:"active",memberships:{some:{userId:gate.user.id,status:"active",unitId:{not:null},unit:{occupancyStatus:"occupied"}}}}},select:{id:true,communityId:true}});
 if(!observed)return new NextResponse(null,{status:204,headers});
 const now=new Date();
 await captureProductEvent({userId:gate.user.id,event:"request_viewed",eventId:`visible:${observed.id}:${now.toISOString().slice(0,10)}`,occurredAt:now,properties:{requestId:observed.id,communityId:observed.communityId,role:"homeowner"}});
 return new NextResponse(null,{status:204,headers});
}
