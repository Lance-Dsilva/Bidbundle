import { serviceCategoryLabel } from "@/lib/service-categories";
import type { VendorRequestSummary } from "@/lib/vendor-sourcing-types";

/**
 * Plain-text invitation sent to a company that is not on Bundleen yet.
 * Every number comes from the live request (joined homes, deadline); nothing is
 * invented, and no resident or street-level data is included.
 */
export type VendorInvitationCopyInput = {
  summary: Pick<VendorRequestSummary, "category" | "areaLabel" | "homeCount" | "biddingClosesAt">;
  bidUrl: string;
  unsubscribeUrl: string;
  postalAddress: string;
  /** 0 = first invitation, 1 = 3-day reminder, 2 = day-before reminder. */
  slot: number;
};

const DEADLINE_TIME_ZONE = "America/Los_Angeles";

export function formatBidDeadline(iso: string): string {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: DEADLINE_TIME_ZONE, timeZoneName: "short" })
    .format(new Date(iso));
}

function formatShortDeadline(iso: string): string {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: DEADLINE_TIME_ZONE }).format(new Date(iso));
}

/** "12 homes in Irvine, CA need pool care" — falls back to no number when nobody has joined yet. */
export function vendorDemandHeadline(summary: VendorInvitationCopyInput["summary"]): string {
  const service = serviceCategoryLabel(summary.category).toLowerCase();
  const homes = summary.homeCount === 1 ? "1 home" : summary.homeCount > 1 ? `${summary.homeCount} homes` : "Homes";
  return `${homes} in ${summary.areaLabel} ${summary.homeCount === 1 ? "needs" : "need"} ${service}`;
}

export function buildVendorInvitationEmail(input: VendorInvitationCopyInput): { subject: string; text: string } {
  const { summary } = input;
  const headline = vendorDemandHeadline(summary);
  const shortDeadline = formatShortDeadline(summary.biddingClosesAt);
  const subject = input.slot === 0
    ? `${headline} — submit your bid by ${shortDeadline}`
    : input.slot === 1
      ? `Reminder: ${headline.charAt(0).toLowerCase()}${headline.slice(1)} — bids close ${shortDeadline}`
      : `Last day to bid: ${headline.charAt(0).toLowerCase()}${headline.slice(1)}`;
  const text = [
    `${headline}.`,
    "",
    "Their HOA is using Bundleen to collect bids from local, licensed providers for one shared contract.",
    "",
    `Service: ${serviceCategoryLabel(summary.category)}`,
    `Area: ${summary.areaLabel}`,
    `Homes signed up: ${summary.homeCount}`,
    `Bids close: ${formatBidDeadline(summary.biddingClosesAt)}`,
    "",
    "Register your business and submit your bid:",
    input.bidUrl,
    "",
    "Your license and insurance are verified before any contract is awarded.",
    "",
    "—",
    "Bundleen",
    input.postalAddress,
    `Stop all Bundleen provider invitations: ${input.unsubscribeUrl}`,
  ].join("\n");
  return { subject, text };
}

/** In-app notification + email for providers already registered on Bundleen. */
export function buildRegisteredProviderInvitation(input: { summary: VendorInvitationCopyInput["summary"]; communityName: string; link: string }) {
  const headline = vendorDemandHeadline(input.summary);
  const shortDeadline = formatShortDeadline(input.summary.biddingClosesAt);
  return {
    title: `${input.communityName} invited you to bid`,
    body: `${headline}. Submit your bid in Bundleen by ${shortDeadline}.`,
    subject: `${input.communityName} invited you to bid: ${headline.charAt(0).toLowerCase()}${headline.slice(1)}`,
    text: `${headline}.\n\n${input.communityName} invited you to submit a bid on Bundleen.\nBids close: ${formatBidDeadline(input.summary.biddingClosesAt)}\n\nReview the request and bid: ${input.link}`,
  };
}
