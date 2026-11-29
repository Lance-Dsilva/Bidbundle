import { NextResponse } from "next/server";
import { requireHoaMutation, hoaErrorResponse } from "@/lib/server/hoa-api";
import { sameOriginMutation, privateEnrollmentResponse } from "@/lib/server/shared-enrollment-http";
import { createNeighborReferralLink } from "@/lib/server/referral-credits";
export const runtime="nodejs";
export async function POST(request:Request,{params}:{params:Promise<{requestId:string}>}){
 if(!sameOriginMutation(request))return privateEnrollmentResponse(NextResponse.json({error:"Refresh this page before sharing."},{status:403}));
 const gate=await requireHoaMutation();if(!gate.ok)return privateEnrollmentResponse(gate.response);
 try{return privateEnrollmentResponse(NextResponse.json(await createNeighborReferralLink(gate.user.id,(await params).requestId)));}
 catch(error){return privateEnrollmentResponse(hoaErrorResponse("Neighbor referral",error));}
}
