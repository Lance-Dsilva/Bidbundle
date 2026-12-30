/**
 * The signed papers behind a service (#146). They are signed outside the app and
 * an administrator records them. Without them a provider is not presented to
 * residents, as the HOA agreement (section 4.1) promises.
 */
export const PAPER_KINDS = ["hoa_agreement", "provider_agreement", "hoa_promise", "workers_comp", "w9"] as const;
export type PaperKind = (typeof PAPER_KINDS)[number];

/** The community agreement runs for 90 days, counting the first one. */
export const HOA_TERM_DAYS = 90;

export const PAPERS: Record<PaperKind, { title: string; help: string; party: string; starts: string; ends: string | null; forProvider: boolean; forCommunity: boolean }> = {
  hoa_agreement: { title: "Bundleen Community Service Agreement", help: "It ends by itself on its last day. For a signed extension, record it again with the new last day.", party: "Signed by", starts: "First day of the program", ends: "Last day", forProvider: false, forCommunity: true },
  provider_agreement: { title: "Provider agreement", help: "The signed agreement between Bundleen and this provider.", party: "Signed by", starts: "Date signed", ends: null, forProvider: true, forCommunity: false },
  hoa_promise: { title: "Promise to the HOA", help: "Exhibit D of the HOA’s agreement. The provider signs one for each HOA.", party: "Signed by", starts: "Date signed", ends: null, forProvider: true, forCommunity: true },
  workers_comp: { title: "Workers’ compensation", help: "It covers everyone who does the work. Visits stop when it ends.", party: "Insurer", starts: "Starts", ends: "Last day", forProvider: true, forCommunity: false },
  w9: { title: "Form W-9", help: "Needed before the first payout. Record only that you have it, never the tax number.", party: "Signed by", starts: "Date signed", ends: null, forProvider: true, forCommunity: false },
};

export type SignedPaperView = { id: string; kind: PaperKind; communityId: string | null; community: string | null; party: string; startsOn: string; endsOn: string | null; recordedByName: string; recordedAt: string; current: boolean };

const DAY = 86_400_000;
export const dateKey = (date: Date) => date.toISOString().slice(0, 10);
export const addDays = (key: string, days: number) => dateKey(new Date(Date.parse(`${key}T00:00:00Z`) + days * DAY));
export const lastDayOfTerm = (firstDay: string) => addDays(firstDay, HOA_TERM_DAYS - 1);

export const paperDate = (key: string) => new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(`${key}T00:00:00Z`));

/** Dates are whole UTC days and the last day still counts, as for licenses and insurance. */
export const paperCounts = (paper: { endsOn: Date | null }, now = new Date()) => !paper.endsOn || dateKey(paper.endsOn) >= dateKey(now);
