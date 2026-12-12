import { stripeFeatureEnabled } from "@/lib/server/stripe-feature-enabled";
import { requireProviderMutation, requireProviderUser, hoaErrorResponse, readHoaBody } from "@/lib/server/hoa-api";
import { refreshStripeTestPayouts, startStripeTestOnboarding } from "@/lib/server/stripe-test-connect";
import { z } from "zod";
export const runtime = "nodejs";
const schema = z.strictObject({ businessCountry: z.literal("US").optional() });
function protect(response: Response) {
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("X-Content-Type-Options", "nosniff");
  return response;
}
export async function GET() {
  const gate = await requireProviderUser(); if (!gate.ok) return protect(gate.response);
  if (!stripeFeatureEnabled("CONNECT")) return protect(Response.json({ enabled: false }));
  try { return protect(Response.json({ enabled: true, ...await refreshStripeTestPayouts(gate.user.id) })); }
  catch (error) { return protect(hoaErrorResponse("payouts", error)); }
}
export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin || request.headers.get("sec-fetch-site") === "cross-site") return protect(Response.json({ error: "Invalid request origin." }, { status: 403 }));
  const gate = await requireProviderMutation(); if (!gate.ok) return protect(gate.response);
  const body = await readHoaBody(request); if (!body.ok) return protect(body.response);
  const parsed = schema.safeParse(body.value);
  if (!parsed.success) return protect(Response.json({ error: "Confirm the supported business country before continuing." }, { status: 400 }));
  try { return protect(Response.json(await startStripeTestOnboarding(gate.user.id, parsed.data.businessCountry))); }
  catch (error) { return protect(hoaErrorResponse("payouts", error)); }
}
