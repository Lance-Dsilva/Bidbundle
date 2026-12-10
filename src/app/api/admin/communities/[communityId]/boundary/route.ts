import { NextResponse } from "next/server";

import { MAX_BOUNDARY_BYTES } from "@/lib/community-boundary";
import { adminErrorResponse, requireAdminMutation } from "@/lib/server/admin-api";
import { clearCommunityBoundary, setCommunityBoundary } from "@/lib/server/community-address-requests";
import { readJsonBody } from "@/lib/server/profile";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ communityId: string }> };

/** Replaces the community's boundary with the uploaded GeoJSON. */
export async function PUT(request: Request, context: RouteContext): Promise<NextResponse> {
  const gate = await requireAdminMutation();
  if (!gate.ok) return gate.response;
  const body = await readJsonBody(request, MAX_BOUNDARY_BYTES);
  if (!body.ok) return body.response;
  const { communityId } = await context.params;
  try {
    return NextResponse.json({ boundary: await setCommunityBoundary(communityId, body.value) });
  } catch (error) {
    return adminErrorResponse("community boundary", error);
  }
}

export async function DELETE(_request: Request, context: RouteContext): Promise<NextResponse> {
  const gate = await requireAdminMutation();
  if (!gate.ok) return gate.response;
  const { communityId } = await context.params;
  try {
    await clearCommunityBoundary(communityId);
    return NextResponse.json({ boundary: null });
  } catch (error) {
    return adminErrorResponse("community boundary", error);
  }
}
