import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { z } from "zod";
import { readJsonBody } from "@/lib/server/profile";
import { guardHoaMutation } from "@/lib/server/auth-guard";
import { analyticsConfig } from "@/lib/server/product-analytics";
import { captureInvitationOpen } from "@/lib/server/product-analytics-invitations";
export const runtime="nodejs";
const headers={"Cache-Control":"private, no-store"};
const empty=()=>new NextResponse(null,{status:204,headers});
export async function POST(request:Request){
 if(request.headers.get("origin")!==new URL(request.url).origin)return NextResponse.json({error:"Invalid origin"},{status:403,headers});
 if(!analyticsConfig())return empty();
 const identity=await auth();if(!identity.userId)return empty();
 if(await guardHoaMutation(`analytics-invite:${identity.userId}`))return empty();
 const body=await readJsonBody(request,1024);if(!body.ok)return body.response;
 const parsed=z.object({invitationId:z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/)}).strict().safeParse(body.value);
 if(!parsed.success)return NextResponse.json({error:"Invalid observation"},{status:400,headers});
 await captureInvitationOpen(parsed.data.invitationId);return empty();
}
