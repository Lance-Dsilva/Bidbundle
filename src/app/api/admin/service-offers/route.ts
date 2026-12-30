import { NextResponse } from "next/server";
import { z } from "zod";

import { adminErrorResponse, readAdminBody, requireAdminMutation, validationErrorResponse } from "@/lib/server/admin-api";
import { awardBid } from "@/lib/server/hoa-market";
import { captureRequestAwarded } from "@/lib/server/product-analytics-bidding";
import { fieldErrors } from "@/lib/validation/profile";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.strictObject({
  requestId: z.string().min(1).max(128),
  bidId: z.string().min(1).max(128),
  expectedBidVersion: z.number().int().positive(),
});

/** Presents one checked provider to an HOA's residents (#146). */
export async function POST(request: Request): Promise<NextResponse> {
  const gate = await requireAdminMutation();
  if (!gate.ok) return gate.response;
  const body = await readAdminBody(request);
  if (!body.ok) return body.response;
  const parsed = schema.safeParse(body.value);
  if (!parsed.success) return validationErrorResponse(fieldErrors(parsed.error));
  try {
    const { requestId, ...input } = parsed.data;
    const agreementId = await awardBid(gate.user.id, requestId, input);
    await captureRequestAwarded(gate.user.id, requestId, agreementId);
    return NextResponse.json({ agreementId }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return adminErrorResponse("service offer", error);
  }
}
