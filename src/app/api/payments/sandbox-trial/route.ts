import { z } from "zod";
import { authorizeRequest } from "@/lib/server/auth";
import { guardHoaMutation, guardFailureResponse } from "@/lib/server/auth-guard";
import { readHoaBody } from "@/lib/server/hoa-api";
import { HoaWorkflowError } from "@/lib/server/hoa";
import { prepareSandboxTrial, createSandboxTrial, getSandboxTrial } from "@/lib/server/stripe-sandbox-trial";

export const runtime = "nodejs";
const bodySchema = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("prepare") }),
  z.strictObject({ action: z.literal("checkout"), requestId: z.uuid(), requestedAt: z.number().int().nonnegative(), signature: z.string().regex(/^[a-f0-9]{64}$/) }),
]);
function protect(response: Response) {
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("X-Content-Type-Options", "nosniff");
  return response;
}
function failure(error: unknown) {
  return protect(Response.json({ error: error instanceof HoaWorkflowError ? error.message : "Sandbox payment is temporarily unavailable. Retry the same trial." },
    { status: error instanceof HoaWorkflowError ? error.status : 503 }));
}
async function gate() {
  const auth = await authorizeRequest();
  if (!auth.ok) return auth;
  if (!auth.user.isVerified) return { ok: false as const, response: Response.json({ error: "Verify your account before trying a sandbox payment." }, { status: 403 }) };
  const limited = await guardHoaMutation(auth.user.id);
  return limited ? { ok: false as const, response: guardFailureResponse(limited) } : auth;
}
export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin || request.headers.get("sec-fetch-site") === "cross-site") {
    return protect(Response.json({ error: "Invalid request origin." }, { status: 403 }));
  }
  try {
    const auth = await gate(); if (!auth.ok) return protect(auth.response);
    const body = await readHoaBody(request); if (!body.ok) return protect(body.response);
    const parsed = bodySchema.safeParse(body.value);
    if (!parsed.success) return protect(Response.json({ error: "Review the sandbox trial request." }, { status: 400 }));
    if (parsed.data.action === "prepare") return protect(Response.json(await prepareSandboxTrial(auth.user.id)));
    const { action: _action, ...attempt } = parsed.data;
    return protect(Response.json(await createSandboxTrial(auth.user.id, attempt)));
  } catch (error) { return failure(error); }
}
export async function GET(request: Request) {
  try {
    const auth = await gate(); if (!auth.ok) return protect(auth.response);
    const params = new URL(request.url).searchParams;
    if ([...params.keys()].some(key => key !== "session_id") || params.getAll("session_id").length !== 1) {
      return protect(Response.json({ error: "Sandbox payment not found." }, { status: 404 }));
    }
    return protect(Response.json(await getSandboxTrial(auth.user.id, params.get("session_id") ?? "")));
  } catch (error) { return failure(error); }
}
