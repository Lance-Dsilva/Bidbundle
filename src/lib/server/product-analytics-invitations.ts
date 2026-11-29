import "server-only";
import { auth, currentUser } from "@clerk/nextjs/server";
import { db } from "@/lib/server/db";
import { analyticsConfig, captureProductEvent } from "@/lib/server/product-analytics";
/** Observe only an authenticated intended resident opening a usable invitation.
 * Anonymous visits are deliberately not fingerprinted or retroactively linked. */
export async function captureInvitationOpen(invitationId:string){
 if(!analyticsConfig())return;
 try{
  const identity=await auth();if(!identity.userId)return;
  const clerk=await currentUser();const primary=clerk?.emailAddresses.find(e=>e.id===clerk.primaryEmailAddressId);
  if(clerk?.id!==identity.userId||primary?.verification?.status!=="verified")return;
  const [user,invite]=await Promise.all([
   db.user.findUnique({where:{clerkUserId:identity.userId},select:{id:true,role:true}}),
   db.communityInvitation.findUnique({where:{id:invitationId},select:{id:true,email:true,role:true,status:true,revokedAt:true,expiresAt:true,communityId:true,community:{select:{status:true,type:true}}}}),
  ]);
  const occurredAt=new Date();
  if(!user||user.role!=="homeowner"||!invite||invite.role!=="homeowner"||invite.status!=="pending"||invite.revokedAt||invite.community.type!=="hoa"||invite.community.status!=="active"||invite.expiresAt&&invite.expiresAt<=occurredAt||invite.email.trim().toLowerCase()!==primary.emailAddress.trim().toLowerCase())return;
  await captureProductEvent({userId:user.id,event:"invite_opened",eventId:`invitation:${invite.id}`,occurredAt,properties:{communityId:invite.communityId,role:"homeowner"}});
 }catch{console.warn("[analytics] optional invitation observation failed");}
}
