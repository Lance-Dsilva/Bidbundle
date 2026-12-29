import "server-only";

import { requiresRateLimiter } from "@/lib/server/auth-guard";
import { getRequestIp } from "@/lib/server/request-ip";
import { buildIdentifier, consumeRateLimit, isRedisConfigured } from "@/lib/server/rate-limit";

export type CommunityInterestGuardFailure = { status: 403 | 429 | 503; error: string; retryAfterSeconds?: number };
export const COMMUNITY_INTEREST_UNAVAILABLE = "We could not receive your community interest. Please try again shortly.";

/** Anonymous intake protection only; no contact field can confer authority. */
export async function guardCommunityInterest(request: Request): Promise<CommunityInterestGuardFailure | null> {
  return guardAnonymousIntake(request, {
    limit: "communityInterest",
    identifier: "community-interest-v1",
    crossSite: "Submit community interest from this site.",
    unavailable: COMMUNITY_INTEREST_UNAVAILABLE,
  });
}

export const SERVICE_INTEREST_UNAVAILABLE = "We could not save your interest. Please try again shortly.";

/** The same protection for anonymous "I'm interested" sign-ups (#127). */
export async function guardServiceInterest(request: Request): Promise<CommunityInterestGuardFailure | null> {
  return guardAnonymousIntake(request, {
    limit: "serviceInterest",
    identifier: "service-interest-v1",
    crossSite: "Submit your interest from this site.",
    unavailable: SERVICE_INTEREST_UNAVAILABLE,
  });
}

export const ADDRESS_REQUEST_UNAVAILABLE = "We could not send your request. Please try again shortly.";

/** The same protection for "request to be added" (#143). */
export async function guardAddressRequest(request: Request): Promise<CommunityInterestGuardFailure | null> {
  return guardAnonymousIntake(request, {
    limit: "addressRequest",
    identifier: "address-request-v1",
    crossSite: "Send your request from this site.",
    unavailable: ADDRESS_REQUEST_UNAVAILABLE,
  });
}

export const WEBSITE_INQUIRY_UNAVAILABLE = "We could not send your request. Please try again shortly.";

/** The same protection for the public homepage forms. */
export async function guardWebsiteInquiry(request: Request): Promise<CommunityInterestGuardFailure | null> {
  return guardAnonymousIntake(request, {
    limit: "websiteInquiry",
    identifier: "website-inquiry-v1",
    crossSite: "Send your request from this site.",
    unavailable: WEBSITE_INQUIRY_UNAVAILABLE,
  });
}

export const INSTANT_PRICES_UNAVAILABLE = "We could not look up prices right now. Please try again shortly.";

/** The same protection for public instant-price lookups (#117). */
export async function guardInstantPrices(request: Request): Promise<CommunityInterestGuardFailure | null> {
  return guardAnonymousIntake(request, {
    limit: "instantPrices",
    identifier: "instant-prices-v1",
    crossSite: "Look up prices from this site.",
    unavailable: INSTANT_PRICES_UNAVAILABLE,
  });
}

async function guardAnonymousIntake(
  request: Request,
  options: { limit: "communityInterest" | "serviceInterest" | "addressRequest" | "websiteInquiry" | "instantPrices"; identifier: string; crossSite: string; unavailable: string },
): Promise<CommunityInterestGuardFailure | null> {
  const origin = request.headers.get("origin");
  const site = request.headers.get("sec-fetch-site");
  if ((origin !== null && origin !== new URL(request.url).origin) ||
      (site !== null && site !== "same-origin" && site !== "none")) {
    return { status: 403, error: options.crossSite };
  }
  if (!isRedisConfigured()) {
    // Like existing guards, bare local development may run without Redis.
    // Production and every Vercel environment, including Preview, fail closed.
    return requiresRateLimiter() ? { status: 503, error: options.unavailable } : null;
  }
  if (!process.env.RATE_LIMIT_IDENTIFIER_SECRET?.trim()) {
    return { status: 503, error: options.unavailable };
  }
  try {
    const decision = await consumeRateLimit(options.limit, buildIdentifier([options.identifier, getRequestIp(request)]));
    return decision.success ? null : {
      status: 429,
      error: "Too many submissions. Please try again later.",
      retryAfterSeconds: decision.retryAfterSeconds,
    };
  } catch {
    return { status: 503, error: options.unavailable };
  }
}
