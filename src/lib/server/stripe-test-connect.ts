import { stripeFeatureEnabled } from "@/lib/server/stripe-feature-enabled";
import { accountField, payoutField } from "@/lib/server/stripe-provenance";
import { requireSandboxStripeStorage } from "@/lib/server/stripe-storage-guard";
import "server-only";
import { stripeLivemode, isStripeSecretKeyForMode } from "@/lib/server/stripe-mode";
import Stripe from "stripe";
import { createHash } from "node:crypto";
import { db } from "@/lib/server/db";
import { HoaWorkflowError } from "@/lib/server/hoa";
import { z } from "zod";

function stripeClient() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!stripeFeatureEnabled("CONNECT") || !isStripeSecretKeyForMode(key)) {
    throw new HoaWorkflowError("Payout setup is unavailable.", 503);
  }
  return new Stripe(key, { timeout: 8000, maxNetworkRetries: 0 });
}
function returnUrl() {
  const raw = stripeLivemode() ? process.env.APP_URL ?? process.env.NEXT_PUBLIC_APP_URL : process.env.STRIPE_TEST_APP_URL;
  if (!raw) throw new HoaWorkflowError("Payout setup is unavailable.", 503);
  let url: URL;
  try { url = new URL(raw); } catch { throw new HoaWorkflowError("Payout setup is unavailable.", 503); }
  if (url.username || url.password || url.search || url.hash ||
      (url.protocol !== "https:" && !(url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname)))) {
    throw new HoaWorkflowError("Payout setup is unavailable.", 503);
  }
  return new URL("/app/provider/profile", url.origin).toString();
}
async function profile(userId: string) {
  const row = await db.providerProfile.findUnique({ where: { userId }, select: { stripeTestAccountId: true, stripeLiveAccountId: true, accountStatus: true } });
  if (!row || row.accountStatus !== "active") throw new HoaWorkflowError("An active provider profile is required.", 403);
  return row;
}
async function ownedAccount(stripe: Stripe, accountId: string, userId: string) {
  // A locally stored ID alone does not authorize opening that account's setup.
  // v2 accounts remain readable through this documented v1 representation.
  const account = await stripe.accounts.retrieve(accountId);
  if (account.id !== accountId || account.metadata?.bundleenProviderUserId !== userId) {
    throw new HoaWorkflowError("Payout account could not be verified.", 409);
  }
  return account;
}
export async function startStripeTestOnboarding(userId: string, businessCountry?: "US") {
  requireSandboxStripeStorage();
  const stripe = stripeClient(); const returnTo = returnUrl();
  let accountId = (await profile(userId))[accountField()];
  if (!accountId) {
    if (businessCountry !== "US") throw new HoaWorkflowError("Confirm that your business is based in the United States before starting payout setup.", 400);
    const provider = await db.user.findUnique({ where: { id: userId }, select: { email: true, role: true, isVerified: true } });
    const contactEmail = z.email().max(254).safeParse(provider?.email.trim().toLowerCase());
    if (!provider?.isVerified || provider.role !== "provider" || !contactEmail.success) throw new HoaWorkflowError("A verified provider email is required before payout setup.", 409);
    // Accounts v2 creation avoids the Accounts v1 creation compatibility policy.
    // Keep Express's application-owned fees/losses and both capabilities: the
    // existing readiness gate still requires charges, payouts AND transfers.
    // The US-only pilot requires an explicit provider assertion, never an
    // inferred/default country. Hosted onboarding collects remaining identity.
    const account = await stripe.v2.core.accounts.create({
      dashboard: "express",
      contact_email: contactEmail.data,
      identity: { country: "us" },
      defaults: { responsibilities: { fees_collector: "application", losses_collector: "application" } },
      configuration: {
        merchant: { capabilities: { card_payments: { requested: true } } },
        recipient: { capabilities: { stripe_balance: { stripe_transfers: { requested: true } } } },
      },
      metadata: { bundleenProviderUserId: userId },
    }, {
      idempotencyKey: `bundleen-${stripeLivemode() ? "live" : "test"}-connect-v2:${createHash("sha256").update(userId).digest("hex")}`,
    });
    if (account.object !== "v2.core.account" || !/^acct_[A-Za-z0-9]+$/.test(account.id) || account.livemode !== stripeLivemode() || account.metadata?.bundleenProviderUserId !== userId) {
      throw new HoaWorkflowError("Payout account could not be verified.", 409);
    }
    await db.providerProfile.updateMany({ where: { userId, accountStatus: "active", [accountField()]: null }, data: { [accountField()]: account.id, [payoutField()]: "pending" } });
    accountId = (await profile(userId))[accountField()];
  }
  if (!accountId) throw new HoaWorkflowError("Payout setup is unavailable.", 503);
  await ownedAccount(stripe, accountId, userId);
  if ((await profile(userId))[accountField()] !== accountId) throw new HoaWorkflowError("Provider account changed. Please retry.", 409);
  // Existing account IDs are reused; never recreate an account to change API
  // versions. Stripe documents v1/v2 interoperability for the same acct_ ID.
  const link = await stripe.v2.core.accountLinks.create({ account: accountId, use_case: {
    type: "account_onboarding", account_onboarding: { return_url: returnTo, refresh_url: returnTo },
  } });
  if (link.object !== "v2.core.account_link" || link.account !== accountId || link.livemode !== stripeLivemode()) {
    throw new HoaWorkflowError("Payout setup is unavailable.", 503);
  }
  // Do not trust a caller-supplied redirect or expose a link after suspension/account replacement.
  if ((await profile(userId))[accountField()] !== accountId) throw new HoaWorkflowError("Provider account changed. Please retry.", 409);
  const url = new URL(link.url);
  if (url.protocol !== "https:" || url.hostname !== "connect.stripe.com" || url.username || url.password) {
    throw new HoaWorkflowError("Payout setup is unavailable.", 503);
  }
  return { url: link.url };
}
export function stripeTestPayoutStatus(account: { charges_enabled: boolean; payouts_enabled: boolean; requirements?: Pick<Stripe.Account.Requirements, "disabled_reason" | "past_due"> | null; capabilities?: Pick<Stripe.Account.Capabilities, "transfers"> }) {
  if (account.requirements?.disabled_reason || account.requirements?.past_due?.length) return "restricted";
  return account.charges_enabled && account.payouts_enabled && account.capabilities?.transfers === "active" ? "active" : "pending";
}
async function verifyStripeTestPayouts(userId: string) {
  const stripe = stripeClient(); const current = await profile(userId);
  const accountId = current[accountField()];
  if (!accountId) return { status: "not_connected" };
  const account = await ownedAccount(stripe, accountId, userId);
  const status = stripeTestPayoutStatus(account);
  const updated = await db.providerProfile.updateMany({ where: { userId, accountStatus: "active", [accountField()]: account.id }, data: { [payoutField()]: status } });
  if (updated.count !== 1) throw new HoaWorkflowError("Provider account changed. Please retry.", 409);
  return { status, accountId: account.id };
}

export async function refreshStripeTestPayouts(userId: string) {
  requireSandboxStripeStorage();
  const result = await verifyStripeTestPayouts(userId);
  return { status: result.status };
}

/** A redirect or cached active status is never enough to authorize an award. */
export async function requireStripeTestAwardPayouts(userId: string): Promise<string> {
  requireSandboxStripeStorage();
  const result = await verifyStripeTestPayouts(userId);
  if (result.status !== "active" || !result.accountId) {
    throw new HoaWorkflowError("This provider must finish payout setup before this request can be awarded.", 409);
  }
  return result.accountId;
}
