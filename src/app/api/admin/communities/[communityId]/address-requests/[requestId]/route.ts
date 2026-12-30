import { NextResponse } from "next/server";

import { addressRequestDecisionSchema } from "@/lib/community-boundary";
import { adminErrorResponse, readAdminBody, requireAdminMutation } from "@/lib/server/admin-api";
import { decideAddressRequest } from "@/lib/server/community-address-requests";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ communityId: string; requestId: string }> };

/** Approve (adds the home to the address list) or decline a request. */
export async function POST(request: Request, context: RouteContext): Promise<NextResponse> {
  const gate = await requireAdminMutation();
  if (!gate.ok) return gate.response;
  const body = await readAdminBody(request);
  if (!body.ok) return body.response;
  const parsed = addressRequestDecisionSchema.safeParse(body.value);
  if (!parsed.success) return NextResponse.json({ error: "Choose approve or decline." }, { status: 400 });
  const { communityId, requestId } = await context.params;
  try {
    return NextResponse.json(await decideAddressRequest(gate.user, communityId, requestId, parsed.data.decision, request.url));
  } catch (error) {
    return adminErrorResponse("address request decision", error);
  }
}
