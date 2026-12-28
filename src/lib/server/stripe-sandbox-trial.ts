import { stripeMode } from "@/lib/server/stripe-mode";
import "server-only";
import Stripe from "stripe";
import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { db } from "@/lib/server/db";
import { HoaWorkflowError } from "@/lib/server/hoa";

const RETURN_TO = "https://bundleen.com/app/payment-test";
const PURPOSE = "bundleen-sandbox-trial-v1";
const uuid = z.uuid();
const sessionIdSchema = z.string().regex(/^cs_test_[A-Za-z0-9]+$/).max(255);
export type SandboxTrialStatus = "open" | "paid" | "pending" | "expired";
export type SandboxTrialRequest = { requestId: string; requestedAt: number; signature: string };

export function sandboxTrialEnabled() {
  return stripeMode() === "test" && process.env.STRIPE_TEST_CHECKOUT_TRIAL === "1" &&
    /^(sk|rk)_test_[A-Za-z0-9]+$/.test(process.env.STRIPE_SECRET_KEY ?? "");
}
function signingKey() {
  if (!sandboxTrialEnabled()) throw new HoaWorkflowError("The sandbox payment trial is unavailable.", 503);
  return process.env.STRIPE_SECRET_KEY!;
}
function client() {
  return new Stripe(signingKey(), { timeout: 8000, maxNetworkRetries: 0 });
}
async function owner(userId: string) {
  const user = await db.user.findUnique({ where: { id: userId }, select: { id: true, isVerified: true } });
  if (!user?.isVerified || user.id !== userId) throw new HoaWorkflowError("Verify your account before trying a sandbox payment.", 403);
  return createHash("sha256").update(`sandbox-trial-owner:${userId}`).digest("hex");
}
function signature(ownerId: string, requestId: string, requestedAt: number) {
  return createHmac("sha256", signingKey()).update(JSON.stringify([PURPOSE, ownerId, requestId, requestedAt])).digest("hex");
}
export async function prepareSandboxTrial(userId: string): Promise<SandboxTrialRequest> {
  signingKey();
  const ownerId = await owner(userId), requestId = randomUUID(), requestedAt = Date.now();
  return { requestId, requestedAt, signature: signature(ownerId, requestId, requestedAt) };
}
function validateSession(session: Stripe.Checkout.Session, expectedId: string | undefined, ownerId: string, attempt?: SandboxTrialRequest) {
  if (!sessionIdSchema.safeParse(session.id).success || (expectedId && session.id !== expectedId) ||
    session.livemode !== false || session.mode !== "payment" || session.currency !== "usd" ||
    session.amount_total !== 100 || session.amount_subtotal !== 100 ||
    session.client_reference_id !== ownerId || session.metadata?.trialPurpose !== PURPOSE ||
    session.metadata?.trialOwner !== ownerId || !uuid.safeParse(session.metadata?.trialRequest).success ||
    (attempt && (session.metadata?.trialRequest !== attempt.requestId || session.metadata?.trialIssuedAt !== String(attempt.requestedAt)))) {
    throw new HoaWorkflowError("Sandbox payment result could not be verified.", 404);
  }
  if (!["open", "complete", "expired"].includes(session.status ?? "") ||
    !["paid", "unpaid"].includes(session.payment_status)) {
    throw new HoaWorkflowError("Sandbox payment result could not be verified.", 409);
  }
}
function status(session: Stripe.Checkout.Session): SandboxTrialStatus {
  if (session.status === "complete" && session.payment_status === "paid") return "paid";
  if (session.status === "expired") return "expired";
  return session.status === "open" ? "open" : "pending";
}
function safeCheckoutUrl(raw: string | null, sessionId: string) {
  let url: URL;
  try { url = new URL(raw ?? ""); } catch { throw new HoaWorkflowError("Sandbox Checkout is temporarily unavailable. Retry the same trial.", 503); }
  if (url.protocol !== "https:" || url.hostname !== "checkout.stripe.com" || url.port || url.username || url.password ||
    ![`/pay/${sessionId}`, `/c/pay/${sessionId}`, `/g/pay/${sessionId}`].includes(url.pathname)) {
    throw new HoaWorkflowError("Sandbox Checkout is temporarily unavailable. Retry the same trial.", 503);
  }
  return url.href;
}

export async function createSandboxTrial(userId: string, request: SandboxTrialRequest) {
  const stripe = client();
  if (!uuid.safeParse(request.requestId).success || !Number.isSafeInteger(request.requestedAt) ||
    !/^[a-f0-9]{64}$/.test(request.signature) ||
    request.requestedAt > Date.now() + 60_000 || request.requestedAt < Date.now() - 23 * 60 * 60 * 1000) {
    throw new HoaWorkflowError("This trial request has expired. Start a new trial explicitly.", 409);
  }
  const ownerId = await owner(userId);
  if (!timingSafeEqual(Buffer.from(request.signature, "hex"), Buffer.from(signature(ownerId, request.requestId, request.requestedAt), "hex"))) {
    throw new HoaWorkflowError("Sandbox trial request could not be verified. Start a new trial explicitly.", 409);
  }
  const metadata = { trialPurpose: PURPOSE, trialOwner: ownerId, trialRequest: request.requestId, trialIssuedAt: String(request.requestedAt) };
  const session = await stripe.checkout.sessions.create({
    mode: "payment", allowed_payment_method_types: ["card"], adaptive_pricing: { enabled: false },
    client_reference_id: ownerId, metadata,
    line_items: [{ quantity: 1, price_data: { currency: "usd", unit_amount: 100,
      product_data: { name: "Bundleen Sandbox Beta — simulated $1 trial", description: "Test payment only. No real money and no service booking." } } }],
    payment_intent_data: { metadata },
    success_url: `${RETURN_TO}?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${RETURN_TO}?cancelled=1`,
  }, { idempotencyKey: `bundleen-sandbox-trial:${createHash("sha256").update(`${ownerId}:${request.requestId}:${request.requestedAt}`).digest("hex")}` });
  validateSession(session, undefined, ownerId, request);
  // Recheck current account authority after the external request.
  await owner(userId);
  return { sessionId: session.id, status: status(session),
    checkoutUrl: session.status === "open" ? safeCheckoutUrl(session.url, session.id) : null };
}

export async function getSandboxTrial(userId: string, sessionId: string) {
  const stripe = client();
  if (!sessionIdSchema.safeParse(sessionId).success) throw new HoaWorkflowError("Sandbox payment not found.", 404);
  const ownerId = await owner(userId);
  const session = await stripe.checkout.sessions.retrieve(sessionId);
  validateSession(session, sessionId, ownerId);
  await owner(userId);
  // Deliberately omit customer, receipt/email, payment intent and client secrets.
  return { status: status(session), amountCents: 100, currency: "usd" as const };
}
