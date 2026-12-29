import { NextResponse } from "next/server";

import { hoaErrorResponse, requireHoaMutation } from "@/lib/server/hoa-api";
import { skipVisit } from "@/lib/server/visit-changes";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ visitId: string }> };

/** The resident who pays for a recurring visit skips it (#138). */
export async function POST(_request: Request, context: RouteContext): Promise<NextResponse> {
  const gate = await requireHoaMutation();
  if (!gate.ok) return gate.response;
  const { visitId } = await context.params;
  try {
    await skipVisit(gate.user.id, visitId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return hoaErrorResponse("visit skip", error);
  }
}
