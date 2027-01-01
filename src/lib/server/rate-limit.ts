import "server-only";

import { createHash } from "node:crypto";

import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

import { getRateLimitRedisCredentials as getRedisCredentials } from "@/lib/server/rate-limit-config";
import { isUnknownIp } from "@/lib/server/request-ip";

/**
 * Upstash-backed protection for Bundleen-owned account/profile mutations.
 * Clerk independently protects its managed sign-in and sign-up endpoints.
 *
 * These thresholds are initial security defaults, not tuned values. Revisit
 * them once real traffic shows how often ordinary users retry these actions.
 */
export const RATE_LIMITS = {
  /** Anonymous community onboarding interest, bounded per salted network key. */
  communityInterest: { attempts: 10, window: "15 m" },
  /** Anonymous "I'm interested" sign-ups for coming-soon services. */
  serviceInterest: { attempts: 10, window: "15 m" },
  /** Public "request to be added" to a community's address list. */
  addressRequest: { attempts: 5, window: "15 m" },
  /** Public homepage forms. Each one emails staff, so the limit is lower. */
  websiteInquiry: { attempts: 5, window: "15 m" },
  /** Public instant-price lookups by address; bounds address-list probing. */
  instantPrices: { attempts: 20, window: "15 m" },
  /** Anonymous address-stage coverage reads, scoped to a salted network key. */
  onboardingCoverage: { attempts: 20, window: "5 m" },
  /** Per-account profile completion. Allows ordinary retries during onboarding. */
  register: { attempts: 20, window: "15 m" },
  /**
   * Per-account saves of the user's own settings: profile, access notes,
   * service interest and notification state. Shared across those routes, and
   * generous because dismissing notifications one by one is ordinary use.
   */
  accountMutation: { attempts: 120, window: "5 m" },
  /** Per-user profile photo uploads. */
  avatarUpload: { attempts: 10, window: "1 h" },
  /**
   * Per-admin internal-portal writes: role assignment, membership changes,
   * provider status and verification.
   *
   * Generous, because a staff member working through a backlog legitimately
   * makes many changes in a sitting. It exists to bound the damage from a
   * stolen admin session or a runaway script, not to pace ordinary work.
   */
  adminMutation: { attempts: 120, window: "5 m" },
  /** HOA manager invitations, requests, and surveys, scoped per manager. */
  hoaMutation: { attempts: 60, window: "5 m" },
  /**
   * Per-account AI assistant messages. This is the primary cost control on
   * the OpenAI bill, not just abuse prevention — bounded tighter than the
   * write-mutation buckets above because each request pays for a model call.
   */
  aiChat: { attempts: 20, window: "5 m" },
  /**
   * Per-account support writes: creating a ticket, replying, and admin queue
   * actions. Generous enough for a real back-and-forth conversation, tight
   * enough that a stolen session cannot flood the queue.
   */
  supportMutation: { attempts: 40, window: "5 m" },
  /**
   * Per-admin, per-ticket AI generation. The tightest bucket in the file:
   * every call is a paid model request, and repeated clicks on `Generate`
   * must not each become one.
   */
  supportAi: { attempts: 8, window: "5 m" },
  /**
   * Broadcast composition and sending. Deliberately small — a global send is
   * a once-in-an-incident action, never a loop.
   */
  broadcastMutation: { attempts: 20, window: "10 m" },
  /**
   * Per-resident amenity writes: booking, cancelling, reporting an issue,
   * replying on a thread. Sized for a person using the app, not a script
   * hammering the last free slot.
   */
  amenityMutation: { attempts: 40, window: "5 m" },
  /**
   * Per-account amenity photo uploads. Tighter than the write bucket: every
   * upload decodes and re-encodes an image, so it costs real CPU.
   */
  amenityMediaUpload: { attempts: 20, window: "1 h" },
  /**
   * Per-manager HOA amenity messages. A closure notice is a rare, deliberate
   * action; this bucket exists so a stolen manager session cannot spam a
   * neighbourhood.
   */
  amenityBroadcast: { attempts: 10, window: "10 m" },
} as const;

type LimiterName = keyof typeof RATE_LIMITS;

export class RateLimiterUnavailableError extends Error {
  constructor(message = "Rate limiter is unavailable.") {
    super(message);
    this.name = "RateLimiterUnavailableError";
  }
}

export type RateLimitDecision = {
  success: boolean;
  limit: number;
  remaining: number;
  /** Epoch milliseconds at which the window resets. */
  reset: number;
  /** Whole seconds until reset, floored at 1, for the `Retry-After` header. */
  retryAfterSeconds: number;
};

/**
 * Turns identifying limiter inputs into a stable, non-reversible bucket key.
 *
 * Redis keys end up in Upstash's storage, logs, and console, so raw account
 * identifiers or network addresses never go in. The digest is salted with
 * `RATE_LIMIT_IDENTIFIER_SECRET` to stop someone who reads the key space from
 * confirming a guessed identifier by hashing it themselves.
 */
export function buildIdentifier(parts: readonly string[]): string {
  const salt = process.env.RATE_LIMIT_IDENTIFIER_SECRET ?? "";
  return createHash("sha256").update(`${salt}:${parts.join("|")}`).digest("hex").slice(0, 32);
}

// Shared with the opt-in build diagnostic; it never exports credentials to a client.

export function isRedisConfigured(): boolean {
  return getRedisCredentials() !== null;
}

let redisClient: Redis | null = null;
const limiterCache = new Map<LimiterName, Ratelimit>();

function getRedis(): Redis {
  const credentials = getRedisCredentials();

  if (!credentials) {
    throw new RateLimiterUnavailableError("Upstash Redis credentials are not configured.");
  }

  redisClient ??= new Redis({ url: credentials.url, token: credentials.token });

  return redisClient;
}

function getLimiter(name: LimiterName): Ratelimit {
  const cached = limiterCache.get(name);
  if (cached) return cached;

  const { attempts, window } = RATE_LIMITS[name];

  const limiter = new Ratelimit({
    redis: getRedis(),
    // Sliding window rather than fixed: a fixed window lets an attacker send
    // `attempts` at the very end of one window and `attempts` again at the
    // start of the next, doubling the effective rate across the boundary.
    limiter: Ratelimit.slidingWindow(attempts, window),
    analytics: false,
    prefix: `bundleen:ratelimit:${name}`,
  });

  limiterCache.set(name, limiter);
  return limiter;
}

/** Test seam: drops the cached client so env changes take effect. */
export function resetRateLimiterCache(): void {
  redisClient = null;
  limiterCache.clear();
}

/**
 * Consumes one token from `name` for `identifier`.
 *
 * Throws {@link RateLimiterUnavailableError} when Redis is unreachable or
 * unconfigured. Callers must treat that as a hard failure rather than an
 * allow: swallowing it would leave the endpoint running with no brute-force
 * protection at exactly the moment an attacker is hammering it.
 */
export async function consumeRateLimit(
  name: LimiterName,
  identifier: string,
): Promise<RateLimitDecision> {
  let result: Awaited<ReturnType<Ratelimit["limit"]>>;

  try {
    result = await getLimiter(name).limit(identifier);
  } catch (error) {
    if (error instanceof RateLimiterUnavailableError) throw error;
    throw new RateLimiterUnavailableError("Rate limiter request failed.");
  }

  // `pending` covers Upstash's background bookkeeping. It is awaited so the
  // serverless function is not frozen mid-write, and its failure is ignored
  // because the limit decision above has already been made.
  await result.pending.catch(() => undefined);

  return {
    success: result.success,
    limit: result.limit,
    remaining: result.remaining,
    reset: result.reset,
    retryAfterSeconds: toRetryAfterSeconds(result.reset),
  };
}

/**
 * `Retry-After` must be a positive integer number of seconds. A reset that has
 * already passed, or is under a second away, still has to advertise at least
 * 1 — `Retry-After: 0` invites an immediate retry.
 */
export function toRetryAfterSeconds(resetEpochMs: number, nowMs: number = Date.now()): number {
  return Math.max(1, Math.ceil((resetEpochMs - nowMs) / 1000));
}

/**
 * Whether an IP-scoped limit should be enforced for this address.
 *
 * `next dev` provides no forwarding headers, so every local request would
 * collapse into one shared `unknown` bucket and lock the developer out after
 * five attempts. In production the platform always supplies an IP, so an
 * unknown value there means something is genuinely wrong and is still counted.
 */
export function shouldEnforceIpLimit(ip: string): boolean {
  return !isUnknownIp(ip) || process.env.NODE_ENV === "production";
}
