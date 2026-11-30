import {beforeEach,expect,it,vi} from "vitest";
const m=vi.hoisted(()=>({capture:vi.fn(),config:vi.fn()}));
vi.mock("@/lib/server/product-analytics",()=>({captureProductEvent:m.capture,analyticsConfig:m.config}));
vi.mock("@/lib/server/db",()=>({db:{}}));
import {captureTierUnlocks} from "@/lib/server/product-analytics-tiers";
import {notifyPriceLadderUnlock} from "@/lib/server/price-ladder";
import type {Prisma} from "@/generated/prisma/client";
beforeEach(()=>{vi.clearAllMocks();m.config.mockReturnValue({});});
const row={userId:"resident",requestId:"request",communityId:"community",commitmentId:"commitment",minHomes:10,createdAt:new Date("2026-01-01")};
it("uses original notification time and stable per-recipient tier identity without price/PII",async()=>{await captureTierUnlocks([row]);expect(m.capture).toHaveBeenCalledWith({userId:"resident",event:"tier_unlocked",eventId:"tier:commitment:10",occurredAt:row.createdAt,properties:{requestId:"request",communityId:"community",role:"homeowner"}});});
it("does nothing for disabled capture or invalid evidence",async()=>{m.config.mockReturnValue(null);await captureTierUnlocks([row]);m.config.mockReturnValue({});await captureTierUnlocks([{...row,minHomes:0},{...row,createdAt:new Date("invalid")}]);expect(m.capture).not.toHaveBeenCalled();});
function fixture(count=1){const insert=vi.fn().mockResolvedValue({count});const tx={priceLadderCommitment:{findUnique:vi.fn().mockResolvedValue({id:"commitment",guaranteedPerHomeCents:8000,tiers:[{minHomes:10,perHomeCents:8000}],request:{communityId:"community",community:{type:"hoa"}}})},hoaRequestParticipation:{findMany:vi.fn().mockResolvedValue([{user:{id:"resident",email:"private@example.test",homeownerProfile:{notifyEmail:false}}}])},notification:{createMany:insert},outboxEvent:{createMany:vi.fn()}};return {tx,insert};}
it("returns evidence only for newly inserted notifications using their exact persisted time",async()=>{const {tx,insert}=fixture();const evidence=await notifyPriceLadderUnlock(tx as unknown as Prisma.TransactionClient,"request",10000);expect(evidence).toHaveLength(1);expect(evidence![0].createdAt).toBe(insert.mock.calls[0][0].data[0].createdAt);expect(JSON.stringify(evidence)).not.toContain("private@");expect(m.capture).not.toHaveBeenCalled();});
it("suppresses duplicate insertion and unchanged prices",async()=>{const {tx,insert}=fixture(0);expect(await notifyPriceLadderUnlock(tx as unknown as Prisma.TransactionClient,"request",10000)).toEqual([]);expect(await notifyPriceLadderUnlock(tx as unknown as Prisma.TransactionClient,"request",8000)).toBeUndefined();expect(insert).toHaveBeenCalledTimes(1);});
