import { NextResponse } from "next/server";

import { adminErrorResponse, requireAdminMutation } from "@/lib/server/admin-api";
import { withdrawSignedPaper } from "@/lib/server/signed-papers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Withdraws a paper that was recorded by mistake. The record itself stays. */
export async function DELETE(_request: Request, context: { params: Promise<{ paperId: string }> }): Promise<NextResponse> {
  const gate = await requireAdminMutation();
  if (!gate.ok) return gate.response;
  try {
    await withdrawSignedPaper(gate.user, (await context.params).paperId);
    return NextResponse.json({ removed: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return adminErrorResponse("signed paper", error);
  }
}
