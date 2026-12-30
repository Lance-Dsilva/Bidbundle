import { hoaErrorResponse, requireHoaMutation, requireHoaUser } from "@/lib/server/hoa-api";
import { createNeighborInvite, getInviteStatus } from "@/lib/server/neighbor-invites";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ requestId: string }> };
const noStore = { "Cache-Control": "private, no-store" };

/** Whether this resident can invite neighbors, and how many homes joined from their link (#120). */
export async function GET(_request: Request, context: RouteContext) {
  const gate = await requireHoaUser(); if (!gate.ok) return gate.response;
  try {
    return Response.json(await getInviteStatus(gate.user.id, (await context.params).requestId), { headers: noStore });
  } catch (error) {
    return hoaErrorResponse("neighbor invite", error);
  }
}

/** The resident's own link and a ready-made message. Asking again returns the same link. */
export async function POST(_request: Request, context: RouteContext) {
  const gate = await requireHoaMutation(); if (!gate.ok) return gate.response;
  try {
    return Response.json(await createNeighborInvite(gate.user.id, (await context.params).requestId), { headers: noStore });
  } catch (error) {
    return hoaErrorResponse("neighbor invite", error);
  }
}
