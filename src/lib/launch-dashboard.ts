/** Quotes to collect before choosing a provider, so the manager compares like with like. */
export const TARGET_QUOTES = 3;

/** Opening bidding needs at least one joined home when the request sets no minimum. */
export const DEFAULT_HOMES_TO_START = 1;

export type LaunchServiceInput = {
  requestId: string;
  /** HoaServiceRequest status; decides which step the workflow allows next. */
  requestStatus: string;
  serviceLabel: string;
  minHomes: number | null;
  joinedHomes: number;
  quotesReceived: number;
  quoteChosen: boolean;
  serviceActive: boolean;
};

/** "I'm interested" sign-ups (#127) for one service in one community. */
export type LaunchInterest = { serviceKey: string; serviceName: string; count: number };

/** A manager's latest approval of the announcement for one service (#124). */
export type LaunchApproval = { serviceKey: string; serviceName: string; approvedAt: string };

export type LaunchCommunityInput = {
  id: string;
  name: string;
  type: "hoa" | "neighborhood";
  /** HOA onboarding milestone; null for neighborhoods. */
  onboardingStatus: string | null;
  services: LaunchServiceInput[];
  /** Interest sign-ups per service; omitted means none. */
  interest?: LaunchInterest[];
  approvals?: LaunchApproval[];
  /** When the HOA last emailed a shared service to its residents from Bundleen. */
  emailedAt?: string | null;
};

export type LaunchService = LaunchServiceInput & { neededHomes: number; homesToStart: number };

export type LaunchStatus = "active" | "gathering" | "not_started";

export type LaunchCommunity = {
  id: string;
  name: string;
  type: "hoa" | "neighborhood";
  rollout: "started" | "not_started" | "not_applicable";
  services: LaunchService[];
  /** Most sign-ups first; services with none are left out. */
  interest: LaunchInterest[];
  /** Newest first. */
  approvals: LaunchApproval[];
  emailedAt: string | null;
  status: LaunchStatus;
  nextStep: string;
  /** Fewest homes any not-yet-active service still needs; null when none is gathering. */
  homesToStart: number | null;
};

const ROLLOUT_STARTED = new Set(["residents_inviting", "live"]);

function plural(count: number, word: string) {
  return `${count} more ${word}${count === 1 ? "" : "s"}`;
}

function nextStep(community: Omit<LaunchCommunity, "nextStep">): string {
  if (community.status === "active") return "Grow active services";
  if (community.services.length === 0) return "Open a service request";
  if (community.rollout === "not_started") return "Send announcement";
  const closest = community.services.find((service) => !service.serviceActive)!;
  switch (closest.requestStatus) {
    case "collecting_interest":
      return closest.homesToStart > 0 ? `Find ${plural(closest.homesToStart, "home")}` : "Open bidding";
    case "open_for_bids":
      return closest.quotesReceived < TARGET_QUOTES ? `Get ${plural(TARGET_QUOTES - closest.quotesReceived, "quote")}` : "Choose a quote";
    case "bidding_closed":
      return closest.quotesReceived > 0 ? "Choose a quote" : "No quotes: review request";
    default:
      return "Start service";
  }
}

export function summarizeLaunchCommunity(input: LaunchCommunityInput): LaunchCommunity {
  const services = input.services
    .map((service) => {
      const neededHomes = service.minHomes ?? DEFAULT_HOMES_TO_START;
      return { ...service, neededHomes, homesToStart: Math.max(0, neededHomes - service.joinedHomes) };
    })
    .sort((a, b) => Number(a.serviceActive) - Number(b.serviceActive) || a.homesToStart - b.homesToStart || b.quotesReceived - a.quotesReceived);
  const gathering = services.filter((service) => !service.serviceActive);
  const status: LaunchStatus = services.some((service) => service.serviceActive)
    ? "active"
    : gathering.length > 0
      ? "gathering"
      : "not_started";
  const summary = {
    id: input.id,
    name: input.name,
    type: input.type,
    rollout: input.type === "hoa" ? (input.emailedAt || ROLLOUT_STARTED.has(input.onboardingStatus ?? "") ? "started" : "not_started") : "not_applicable",
    services,
    interest: (input.interest ?? [])
      .filter((entry) => entry.count > 0)
      .sort((a, b) => b.count - a.count || a.serviceName.localeCompare(b.serviceName)),
    approvals: [...(input.approvals ?? [])].sort((a, b) => b.approvedAt.localeCompare(a.approvedAt)),
    emailedAt: input.emailedAt ?? null,
    status,
    homesToStart: gathering.length > 0 ? Math.min(...gathering.map((service) => service.homesToStart)) : null,
  } satisfies Omit<LaunchCommunity, "nextStep">;
  return { ...summary, nextStep: nextStep(summary) };
}

const STATUS_ORDER: Record<LaunchStatus, number> = { gathering: 0, not_started: 1, active: 2 };

/** Closest to starting first: gathering communities by homes still needed, then not started, then already active. */
export function sortByClosestToStart(communities: LaunchCommunity[]): LaunchCommunity[] {
  const joined = (community: LaunchCommunity) => community.services.reduce((sum, service) => sum + service.joinedHomes, 0);
  return [...communities].sort(
    (a, b) =>
      STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
      (a.homesToStart ?? Infinity) - (b.homesToStart ?? Infinity) ||
      joined(b) - joined(a) ||
      a.name.localeCompare(b.name),
  );
}
