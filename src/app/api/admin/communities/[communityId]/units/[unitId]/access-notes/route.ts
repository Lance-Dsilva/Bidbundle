import { NextResponse } from "next/server";

import { viewAccessNotesAsAdmin } from "@/lib/server/access-notes";
import { adminErrorResponse, requireAdminMutation } from "@/lib/server/admin-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ communityId: string; unitId: string }> };

/** POST, not GET: every look writes an audit entry (#142). */
export async function POST(_request: Request, context: RouteContext): Promise<NextResponse> {
  const gate = await requireAdminMutation();
  if (!gate.ok) return gate.response;
  const { communityId, unitId } = await context.params;
  try {
    const accessNotes = await viewAccessNotesAsAdmin(gate.user.id, communityId, unitId);
    return NextResponse.json({ accessNotes }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return adminErrorResponse("access notes view", error);
  }
}
