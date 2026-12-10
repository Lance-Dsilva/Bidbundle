import { NextResponse } from "next/server";

import { adminErrorResponse, requireAdmin } from "@/lib/server/admin-api";
import { getCommunityAddressOverview } from "@/lib/server/community-address-requests";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ communityId: string }> };

/** Boundary summary and "request to be added" queue, pending first. */
export async function GET(_request: Request, context: RouteContext): Promise<NextResponse> {
  const gate = await requireAdmin();
  if (!gate.ok) return gate.response;
  const { communityId } = await context.params;
  try {
    return NextResponse.json(await getCommunityAddressOverview(communityId));
  } catch (error) {
    return adminErrorResponse("address requests", error);
  }
}
