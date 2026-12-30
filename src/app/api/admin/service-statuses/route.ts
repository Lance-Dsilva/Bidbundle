import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";

import { adminErrorResponse, readAdminBody, requireAdminMutation, validationErrorResponse } from "@/lib/server/admin-api";
import { setServiceStatus } from "@/lib/server/service-status";
import { SERVICE_STATUSES } from "@/lib/service-interest";
import { fieldErrors } from "@/lib/validation/profile";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.strictObject({ serviceKey: z.string().min(1).max(64), status: z.enum(SERVICE_STATUSES) });

/** Opens or closes a service on the public homepage (#135). */
export async function POST(request: Request): Promise<NextResponse> {
  const gate = await requireAdminMutation();
  if (!gate.ok) return gate.response;
  const body = await readAdminBody(request);
  if (!body.ok) return body.response;
  const parsed = schema.safeParse(body.value);
  if (!parsed.success) return validationErrorResponse(fieldErrors(parsed.error));
  try {
    const services = await setServiceStatus(gate.user.id, parsed.data.serviceKey, parsed.data.status);
    revalidatePath("/");
    return NextResponse.json({ services }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return adminErrorResponse("service status", error);
  }
}
