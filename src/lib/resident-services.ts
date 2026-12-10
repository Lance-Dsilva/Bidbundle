import type { AgreementSummary, HoaRequestSummary } from "@/lib/hoa-types";

/**
 * "Services in [HOA name]" (#126): sorts a resident's community requests into
 * Active, Gathering and Past, joined services first. Coming-soon services come
 * from the service catalog and leave out any service that already has a live
 * request here, so one service never shows twice.
 */

export type ResidentServiceGroups = {
  active: HoaRequestSummary[];
  gathering: HoaRequestSummary[];
  past: HoaRequestSummary[];
  /** Catalog keys already offered here; hide them from Coming soon. */
  offeredServiceKeys: string[];
};

/** Before a provider's service is running: residents can still join or wait for the HOA's choice. */
const GATHERING_STATUSES = new Set(["collecting_interest", "open_for_bids", "bidding_closed", "awarded"]);
/** Service delivery has started for the community. */
const RUNNING_STATUSES = new Set(["scheduled", "in_progress"]);

/** The catalog key a request offers: its template, else its category. */
export function requestServiceKey(request: Pick<HoaRequestSummary, "serviceTemplateKey" | "category">): string {
  return request.serviceTemplateKey ?? request.category;
}

function byJoinedThenNewest(a: HoaRequestSummary, b: HoaRequestSummary): number {
  return Number(b.viewerResponse === "joined") - Number(a.viewerResponse === "joined") || b.createdAt.localeCompare(a.createdAt);
}

export function groupResidentServices(requests: HoaRequestSummary[], agreements: Pick<AgreementSummary, "requestId" | "status">[]): ResidentServiceGroups {
  const activeAgreements = new Set(agreements.filter((agreement) => agreement.status === "active").map((agreement) => agreement.requestId));
  const active: HoaRequestSummary[] = [];
  const gathering: HoaRequestSummary[] = [];
  const past: HoaRequestSummary[] = [];
  for (const request of requests) {
    if (activeAgreements.has(request.id) || RUNNING_STATUSES.has(request.status)) active.push(request);
    else if (GATHERING_STATUSES.has(request.status)) gathering.push(request);
    else past.push(request);
  }
  return {
    active: active.sort(byJoinedThenNewest),
    gathering: gathering.sort(byJoinedThenNewest),
    past: past.sort(byJoinedThenNewest),
    offeredServiceKeys: [...new Set([...active, ...gathering].map(requestServiceKey))],
  };
}

/** "2 of 3 homes signed up" when the request sets a minimum, else "2 homes signed up". */
export function homesSignedUpLabel(request: Pick<HoaRequestSummary, "joinedCount" | "minHomes">): string {
  if (request.minHomes) return `${request.joinedCount} of ${request.minHomes} ${request.minHomes === 1 ? "home" : "homes"} signed up`;
  return `${request.joinedCount} ${request.joinedCount === 1 ? "home" : "homes"} signed up`;
}
