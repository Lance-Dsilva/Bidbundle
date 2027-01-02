import { NextResponse } from "next/server";
import { z } from "zod";

import {
  adminErrorResponse,
  readAdminBody,
  requireAdminMutation,
  validationErrorResponse,
} from "@/lib/server/admin-api";
import { cleanStoredAvatars } from "@/lib/server/avatar-cleanup";
import { fieldErrors } from "@/lib/validation/profile";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const schema = z.strictObject({
  /** Required, so changing stored photos is always an explicit choice. */
  mode: z.enum(["preview", "apply"]),
  cursor: z.string().min(1).max(64).nullish(),
});

/** One page of the stored profile photo cleanup. Administrators only, not operations staff. */
export async function POST(request: Request): Promise<NextResponse> {
  const gate = await requireAdminMutation();
  if (!gate.ok) return gate.response;
  if (gate.user.adminIsStaffAccount) {
    return NextResponse.json(
      { error: "Only Bundleen administrators can run photo maintenance." },
      { status: 403 },
    );
  }
  const body = await readAdminBody(request);
  if (!body.ok) return body.response;
  const parsed = schema.safeParse(body.value);
  if (!parsed.success) return validationErrorResponse(fieldErrors(parsed.error));

  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) return NextResponse.json({ error: "Photo storage is not configured." }, { status: 503 });

  try {
    const result = await cleanStoredAvatars(parsed.data.mode, parsed.data.cursor ?? null, token);
    console.info("[avatar-cleanup] page finished", {
      actorUserId: gate.user.id,
      mode: result.mode,
      checked: result.checked,
      cleaned: result.cleaned,
      failures: result.failures.length,
    });
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return adminErrorResponse("profile photo cleanup", error);
  }
}
