/**
 * Board packet content for `/hoa/pilot` and its PDF (#123).
 *
 * This is the single source for both the public page and the downloadable
 * PDF, so a board reads the same words on screen and in its agenda packet.
 * Every legal section is a placeholder until counsel reviews the final text:
 * keep `legalDraft` set and do not remove the draft marker before that review.
 * Do not add customer numbers, quotes, counts, rates or prices here.
 */

export const BOARD_PACKET_PAGE_PATH = "/hoa/pilot";
export const BOARD_PACKET_PDF_PATH = "/hoa/pilot/board-packet.pdf";
export const BOARD_PACKET_PDF_FILENAME = "bundleen-board-packet.pdf";
export const BOARD_PACKET_DRAFT_MARKER = "Draft — pending legal review";

export type BoardPacketBlock =
  | { kind: "paragraph"; text: string }
  | { kind: "list"; heading?: string; items: string[] }
  /** Label/value rows, used for sample forms such as the insurance certificate. */
  | { kind: "fields"; rows: { label: string; value: string }[] }
  /** Text a board copies verbatim, such as the resident announcement. */
  | { kind: "quote"; lines: string[] };

export type BoardPacketSection = {
  id: "overview" | "pilot-agreement" | "resident-announcement" | "insurance-certificate" | "reserve-share";
  title: string;
  summary: string;
  /** Legal text awaiting counsel's review; shown with the draft marker. */
  legalDraft: boolean;
  blocks: BoardPacketBlock[];
};

export const boardPacketIntro = {
  title: "Board packet for the Bundleen pilot",
  description:
    "Everything an HOA board or community manager needs for an agenda packet or an attorney’s review: what Bundleen is, the proposed pilot terms, the announcement residents would receive, a sample insurance certificate and the planned reserve share.",
  draftNotice:
    "The legal sections are drafts. Final wording will be reviewed by counsel before any pilot agreement is signed, and your association’s terms will be confirmed in writing before a pilot begins.",
};

export const boardPacketSections: BoardPacketSection[] = [
  {
    id: "overview",
    title: "One-page overview",
    summary: "What Bundleen is, and the one thing the HOA is asked to do.",
    legalDraft: false,
    blocks: [
      { kind: "paragraph", text: "Bundleen groups neighbors who want the same recurring home service, such as pool care or a gardener, so one insured local provider can serve them on the same streets. When the group reaches the next size band, the price drops for every home in it." },
      { kind: "paragraph", text: "Residents choose the services they want and buy them from Bundleen. Bundleen hires and pays the local provider that does the work. Bringing Bundleen to the community has no cost to the association." },
      { kind: "list", heading: "What the HOA does", items: ["Approve one announcement to residents. Bundleen prepares it; the board or manager reviews and approves the wording."] },
      {
        kind: "list",
        heading: "What the HOA does not do",
        items: [
          "Sign a vendor contract. Residents who join buy their own service from Bundleen.",
          "Hand Bundleen a full resident roster. Residents sign up from the announcement. During the pilot, the manager can also invite individual residents by email so they can join.",
          "Handle billing. Residents pay for the services they choose; the association does not collect or pay for residents’ services.",
          "Handle complaints. Bundleen answers resident questions and service problems.",
        ],
      },
    ],
  },
  {
    id: "pilot-agreement",
    title: "Pilot agreement",
    summary: "The proposed one-page terms for a pilot in your community.",
    legalDraft: true,
    blocks: [
      { kind: "paragraph", text: "Proposed terms between the association and Bundleen. Placeholder text until reviewed by counsel; your association’s own approval requirements still apply." },
      {
        kind: "list",
        items: [
          "Term: the pilot runs for 90 days from the date the announcement is sent to residents.",
          "Cost: the pilot is free to the HOA. The association pays no fee and takes on no minimum, volume or purchase commitment.",
          "Ending the pilot: the association can end the pilot with one email to Bundleen. [Notice period, if any, to be confirmed by counsel.]",
          "Indemnification: Bundleen indemnifies the association for [scope to be confirmed by counsel].",
          "Insurance: for the pilot, the association’s provider policy requires general liability insurance naming the HOA as additional insured, and a certificate before service starts in the community. [Coverage limits to be confirmed by counsel.]",
          "Residents: participation is optional for every resident. The association does not endorse, select or guarantee any provider on a resident’s behalf.",
        ],
      },
    ],
  },
  {
    id: "resident-announcement",
    title: "Sample resident announcement",
    summary: "The one announcement the board is asked to approve.",
    legalDraft: true,
    blocks: [
      { kind: "paragraph", text: "Sample wording. Bundleen tailors it to your community; nothing is sent until the board or manager approves it." },
      {
        kind: "quote",
        lines: [
          "Subject: An optional home services program for [Community name] residents",
          "Dear neighbors,",
          "The board has agreed to let Bundleen tell you about an optional resident program for recurring home services, starting with pool care and a gardener.",
          "This is an optional resident program, not an HOA vendor contract. The association is not hiring a provider and does not handle billing or service questions. If you join, you buy your own service from Bundleen, which hires the local provider that does the work.",
          "Neighbors who choose the same service are grouped, and the price for every home drops when the group reaches the next size band. Insured local providers quote one price per group size.",
          "To learn more or sign up, visit [community link]. Questions go to Bundleen at [support contact], not to the HOA or the management company.",
          "— The [Community name] Board",
        ],
      },
    ],
  },
  {
    id: "insurance-certificate",
    title: "Sample insurance certificate",
    summary: "What the board should expect to see from each participating provider.",
    legalDraft: true,
    blocks: [
      { kind: "paragraph", text: "SAMPLE — not a real certificate. It shows the fields a participating provider’s certificate of insurance will include. No real insurer, policy or provider is named here." },
      {
        kind: "fields",
        rows: [
          { label: "Document", value: "SAMPLE certificate of liability insurance" },
          { label: "Insured (provider)", value: "[Provider business name and address]" },
          { label: "Insurer", value: "[Insurance company name]" },
          { label: "Policy number", value: "[Policy number]" },
          { label: "Coverage", value: "[General liability coverage and limits]" },
          { label: "Policy period", value: "[Effective date] to [Expiration date]" },
          { label: "Certificate holder", value: "[Association legal name and address]" },
          { label: "Additional insured", value: "[Association legal name] is named as additional insured" },
          { label: "Description of operations", value: "[Service] for residents of [Community name] arranged through Bundleen" },
        ],
      },
      { kind: "paragraph", text: "Bundleen tracks each certificate’s expiry date. The board can ask Bundleen for the current certificate of any participating provider at any time." },
    ],
  },
  {
    id: "reserve-share",
    title: "Reserve share note",
    summary: "Planned, and only if offered to your community.",
    legalDraft: true,
    blocks: [
      { kind: "paragraph", text: "Reserve-fund revenue sharing is planned, subject to your community’s proposal. It applies only if Bundleen offers it to your association in writing; the rate, if any, is set out in that written offer." },
      {
        kind: "list",
        items: [
          "How it is paid: any reserve share comes out of Bundleen’s own fee. It is never added to residents’ prices and never taken from the provider’s price.",
          "Who receives it: the association only, paid to an account in the association’s name.",
          "How it is recorded: Bundleen issues a periodic statement to the association showing the share earned, any refund adjustments and each payment, so the treasurer can record it in the association’s books.",
          "Who does not: managers and management companies receive nothing — no share, referral fee or other payment from Bundleen.",
        ],
      },
    ],
  },
];
