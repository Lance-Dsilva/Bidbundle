import { NextResponse } from "next/server";

import { requireAdmin } from "@/lib/server/admin-api";
import { listServiceInterestSummary } from "@/lib/server/service-interest";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Interest counts per service per community. Counts only, no contacts. */
export async function GET(): Promise<NextResponse> {
  try {
    const gate = await requireAdmin();
    if (!gate.ok) return gate.response;
    const response = NextResponse.json({ rows: await listServiceInterestSummary() });
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch {
    return NextResponse.json({ error: "We could not load service interest. Please try again." }, { status: 503 });
  }
}
