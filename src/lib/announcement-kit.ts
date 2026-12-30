/**
 * Resident announcement kit (#124): the email, printable flyer and short
 * neighborhood post a manager sends once the HOA agrees to Bundleen.
 *
 * Pure and deterministic: every word comes from the service template, the
 * neighbor tiers and the community's own name, so the same inputs always give
 * the same announcement. It follows the homepage's planned-terms rules (see
 * tests/homepage.test.tsx): no prices, percentages, counts or promises the
 * product cannot keep yet, and anything not live is labelled "planned".
 */
import { getServiceTemplate } from "@/lib/service-templates/catalog";
import { MIN_GROUP_HOMES, NEIGHBOR_TIERS, type ServiceTemplate } from "@/lib/service-templates/schema";

/** Where resident questions go: Bundleen, never the HOA or management company. */
export const ANNOUNCEMENT_SUPPORT_EMAIL = "support@bundleen.com";
/** Fits a Nextdoor or Facebook group post without "see more" on most screens. */
export const ANNOUNCEMENT_POST_MAX_LENGTH = 600;
export const ANNOUNCEMENT_COMMUNITY_NAME_MAX_LENGTH = 120;

const NOT_A_VENDOR_CONTRACT = "optional resident program, not an HOA vendor contract";

// Keyed by string, not the cadence union, so a cadence added to the template
// schema later (for example a resident-chosen frequency, #155) still builds a
// kit instead of failing the type check or printing "undefined".
const CADENCE_LABELS: Record<string, string> = {
  resident_choice: "You choose how often",
  weekly: "Weekly",
  every_2_weeks: "Every two weeks",
  monthly: "Monthly",
  every_2_months: "Every two months",
  quarterly: "Quarterly",
};
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export type AnnouncementKitContent = {
  communityName: string;
  serviceKey: string;
  serviceName: string;
  signUpUrl: string;
  /** Neighbor tier bands, smallest first, e.g. "3–5 homes". */
  groupSizes: string[];
  email: { subject: string; body: string };
  flyer: {
    headline: string;
    subheading: string;
    schedule: string;
    included: string[];
    groupPricing: string;
    startsAt: string;
    planned: string;
    callToAction: string;
    contact: string;
  };
  post: string;
};

/** What the manager page renders: a ready kit, or why it cannot be sent yet. */
type AnnouncementApprovalRecord = { approvedByName: string; approvedAt: string };
/** Approval of the exact text on screen. `earlierApproval` is for text that has since changed. */
export type AnnouncementReview = { textHash: string; canApprove: boolean; approval: AnnouncementApprovalRecord | null; earlierApproval: AnnouncementApprovalRecord | null };

export type AnnouncementKitResult =
  | { status: "ready"; review?: AnnouncementReview; communityName: string; serviceKey: string; serviceName: string; signUpUrl: string; qrSvg: string; kit: AnnouncementKitContent }
  | { status: "not_ready"; reason: "sharing_off" | "no_share" | "no_service_share"; communityName: string; serviceKey: string; serviceName: string };

function cleanCommunityName(value: string): string {
  // Brackets are how the sample announcement marks placeholders; a real name
  // must never read like an unfilled one.
  const name = value.replace(/\s+/g, " ").trim().replace(/\[/g, "(").replace(/\]/g, ")");
  if (!name) throw new Error("Community name is required.");
  if (name.length > ANNOUNCEMENT_COMMUNITY_NAME_MAX_LENGTH) throw new Error("Community name is too long for an announcement.");
  return name;
}

function cleanUrl(value: string): string {
  let url: URL;
  try { url = new URL(value); } catch { throw new Error("Sign-up link must be a full https URL."); }
  if (url.protocol !== "https:" || url.username || url.password) throw new Error("Sign-up link must be a full https URL.");
  return url.toString();
}

function schedule(template: ServiceTemplate): string {
  const { cadence, season } = template.frequency;
  const when = season === "year_round" ? "year-round" : `${MONTHS[season.startMonth - 1]} through ${MONTHS[season.endMonth - 1]}`;
  return `${CADENCE_LABELS[cadence] ?? "Schedule set with your provider"}, ${when}`;
}

function sentenceList(items: readonly string[]): string {
  const lower = items.map((item, index) => index === 0 ? item : item.charAt(0).toLowerCase() + item.slice(1));
  return lower.length < 2 ? lower.join("") : `${lower.slice(0, -1).join(", ")} and ${lower.at(-1)}`;
}

export function buildAnnouncementKit(input: { communityName: string; serviceKey: string; signUpUrl: string; template?: ServiceTemplate }): AnnouncementKitContent {
  const template = input.template ?? getServiceTemplate(input.serviceKey);
  if (!template) throw new Error(`Unknown service: ${input.serviceKey}`);
  const community = cleanCommunityName(input.communityName);
  const url = cleanUrl(input.signUpUrl);
  const service = template.displayName;
  const serviceLower = service.charAt(0).toLowerCase() + service.slice(1);

  const groupSizes = NEIGHBOR_TIERS.map((tier) => tier.maxHomes === null ? `${tier.minHomes}+ homes` : `${tier.minHomes}–${tier.maxHomes} homes`);
  const startsAt = `The first homes can start at the ${MIN_GROUP_HOMES}-home price.`;
  const groupPricing = `Neighbors who choose the same service are grouped. An insured local provider quotes one price for each group size: ${sentenceList(groupSizes)}. When the group reaches the next size band, the price drops for every home in it.`;
  const planned = "You pay monthly, for completed visits only. You see the provider’s name, the work and the full price before you join.";
  const contact = `Questions go to Bundleen at ${ANNOUNCEMENT_SUPPORT_EMAIL}, not to the HOA or the management company.`;

  const email = {
    subject: `An optional ${serviceLower} program for ${community} residents`,
    body: [
      "Dear neighbors,",
      `Bundleen is offering an optional ${serviceLower} program to ${community} residents. This is an ${NOT_A_VENDOR_CONTRACT}. The association is not hiring a provider and does not handle billing or service questions. If you join, you make your own agreement with the provider, and Bundleen charges your card for the provider.`,
      `What each visit includes: ${sentenceList(template.scope)}. Schedule: ${schedule(template).toLowerCase()}.`,
      `How the group price works: ${groupPricing} ${startsAt}`,
      planned,
      `To see the service and join when enrollment is open, visit ${url}`,
      contact,
      `— The ${community} Board`,
    ].join("\n\n"),
  };

  const flyer = {
    headline: `${service} for ${community} residents`,
    subheading: `An ${NOT_A_VENDOR_CONTRACT}. Sign up only if you want it.`,
    schedule: schedule(template),
    included: [...template.scope],
    groupPricing,
    startsAt,
    planned,
    callToAction: "Scan the code or visit the link to see the service and join when enrollment is open.",
    contact,
  };

  const post = `${community} neighbors: Bundleen is offering an optional ${serviceLower} program to residents. It is an ${NOT_A_VENDOR_CONTRACT}. Neighbors who choose it are grouped; the first homes can start at the ${MIN_GROUP_HOMES}-home price, and it drops for every home when the group reaches the next size band. Details: ${url}`;
  if (post.length > ANNOUNCEMENT_POST_MAX_LENGTH) throw new Error("Neighborhood post is too long.");

  return { communityName: community, serviceKey: template.serviceKey, serviceName: service, signUpUrl: url, groupSizes, email, flyer, post };
}

/** Plain text of each part, exactly what a copy button puts on the clipboard. */
export function announcementKitText(kit: AnnouncementKitContent): { email: string; flyer: string; post: string } {
  const { flyer } = kit;
  return {
    email: `Subject: ${kit.email.subject}\n\n${kit.email.body}`,
    flyer: [
      flyer.headline,
      flyer.subheading,
      `Schedule: ${flyer.schedule}`,
      `Each visit includes:\n${flyer.included.map((item) => `- ${item}`).join("\n")}`,
      `How the group price works: ${flyer.groupPricing}`,
      flyer.startsAt,
      flyer.planned,
      `${flyer.callToAction}\n${kit.signUpUrl}`,
      flyer.contact,
    ].join("\n\n"),
    post: kit.post,
  };
}
