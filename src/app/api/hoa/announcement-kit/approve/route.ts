import { z } from "zod";

import { approveAnnouncementKit } from "@/lib/server/announcement-kit";
import { hoaErrorResponse, readHoaBody, requireHoaMutation } from "@/lib/server/hoa-api";

export const runtime = "nodejs";

const schema = z.strictObject({
  communityId: z.string().min(1).max(128),
  serviceKey: z.string().regex(/^[a-z][a-z0-9_]{1,39}$/),
  textHash: z.string().regex(/^[a-f0-9]{64}$/),
});

/** The HOA manager approves the exact announcement text on screen (#124). Nothing is sent. */
export async function POST(request: Request) {
  const gate = await requireHoaMutation();
  if (!gate.ok) return gate.response;
  const body = await readHoaBody(request);
  if (!body.ok) return body.response;
  const parsed = schema.safeParse(body.value);
  if (!parsed.success) return Response.json({ error: "Review the announcement and try again." }, { status: 400 });
  try {
    return Response.json({ approval: await approveAnnouncementKit(gate.user, parsed.data) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return hoaErrorResponse("announcement-approval", error);
  }
}
