import { NextResponse } from "next/server";

import { adminErrorResponse, readAdminBody, requireAdminMutation } from "@/lib/server/admin-api";
import { sendServiceLaunchNotices, ServiceInterestError } from "@/lib/server/service-interest";
import { serviceLaunchNoticeSchema } from "@/lib/service-interest";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Sends the one-time launch notice to everyone interested in a launched service. */
export async function POST(request: Request): Promise<NextResponse> {
  const gate = await requireAdminMutation();
  if (!gate.ok) return gate.response;
  const body = await readAdminBody(request);
  if (!body.ok) return body.response;
  const parsed = serviceLaunchNoticeSchema.safeParse(body.value);
  if (!parsed.success) return NextResponse.json({ error: "Choose a service." }, { status: 400 });

  try {
    return NextResponse.json(await sendServiceLaunchNotices(parsed.data.serviceKey, parsed.data.communityId, parsed.data.requestId));
  } catch (error) {
    if (error instanceof ServiceInterestError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return adminErrorResponse("service launch notices", error);
  }
}
