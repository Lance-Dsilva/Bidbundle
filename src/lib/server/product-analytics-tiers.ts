import "server-only";
import { analyticsConfig, captureProductEvent } from "@/lib/server/product-analytics";
export type TierUnlockEvidence={userId:string;requestId:string;communityId:string;commitmentId:string;minHomes:number;createdAt:Date};
/** Each event represents one resident notified of a newly unlocked tier, not
 * a global tier count. Notification insertion and timestamp commit together. */
export async function captureTierUnlocks(evidence?:TierUnlockEvidence[]){
 if(!analyticsConfig()||!evidence)return;
 for(const row of evidence){
  if(!row.userId||!row.requestId||!row.communityId||!row.commitmentId||!Number.isSafeInteger(row.minHomes)||row.minHomes<1||!(row.createdAt instanceof Date)||!Number.isFinite(row.createdAt.getTime()))continue;
  await captureProductEvent({userId:row.userId,event:"tier_unlocked",eventId:`tier:${row.commitmentId}:${row.minHomes}`,occurredAt:row.createdAt,properties:{requestId:row.requestId,communityId:row.communityId,role:"homeowner"}});
 }
}
