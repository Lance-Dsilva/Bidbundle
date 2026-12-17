import { NextResponse } from "next/server";

import { instantPriceLookupSchema, MAX_INSTANT_PRICE_BODY_BYTES } from "@/lib/instant-prices";
import { guardInstantPrices, INSTANT_PRICES_UNAVAILABLE } from "@/lib/server/community-interest-guard";
import { instantPricesForAddress } from "@/lib/server/instant-prices";
import { readJsonBody, validationErrorResponse } from "@/lib/server/profile";
import { fieldErrors } from "@/lib/validation/profile";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function noStore(response: NextResponse): NextResponse {
  response.headers.set("Cache-Control", "no-store");
  return response;
}

/** Instant prices by address (#117). Anonymous; the address is only used for the lookup. */
export async function POST(request: Request): Promise<NextResponse> {
  try {
    const failure = await guardInstantPrices(request);
    if (failure) return noStore(NextResponse.json({ error: failure.error }, {
      status: failure.status,
      ...(failure.retryAfterSeconds !== undefined ? { headers: { "Retry-After": String(failure.retryAfterSeconds) } } : {}),
    }));
    const body = await readJsonBody(request, MAX_INSTANT_PRICE_BODY_BYTES);
    if (!body.ok) return noStore(body.response);
    const parsed = instantPriceLookupSchema.safeParse(body.value);
    if (!parsed.success) return noStore(validationErrorResponse(fieldErrors(parsed.error)));
    return noStore(NextResponse.json(await instantPricesForAddress(parsed.data)));
  } catch {
    // Driver messages can contain the address. Do not log them.
    return noStore(NextResponse.json({ error: INSTANT_PRICES_UNAVAILABLE }, { status: 503 }));
  }
}
