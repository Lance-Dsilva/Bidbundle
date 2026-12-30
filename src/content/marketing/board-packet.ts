/**
 * Board packet content for `/hoa/board-packet` and its PDF (#123).
 *
 * This is the single source for both the public page and the downloadable
 * PDF, so a board reads the same words on screen and in its agenda packet.
 * The agreement section summarizes the Bundleen Community Service Agreement (#146).
 * If that agreement changes, change this summary with it.
 * Do not add customer numbers, quotes, counts, rates or prices here.
 */

export const BOARD_PACKET_PAGE_PATH = "/hoa/board-packet";
export const BOARD_PACKET_PDF_PATH = "/hoa/board-packet/board-packet.pdf";
export const BOARD_PACKET_PDF_FILENAME = "bundleen-board-packet.pdf";

export type BoardPacketBlock =
  | { kind: "paragraph"; text: string }
  | { kind: "list"; heading?: string; items: string[] }
  /** Label/value rows, used for sample forms such as the insurance certificate. */
  | { kind: "fields"; rows: { label: string; value: string }[] }
  /** Text a board copies verbatim, such as the resident announcement. */
  | { kind: "quote"; lines: string[] };

export type BoardPacketSection = {
  id: "overview" | "service-agreement" | "resident-announcement" | "insurance-certificate";
  title: string;
  summary: string;
  blocks: BoardPacketBlock[];
};

export const boardPacketIntro = {
  title: "Bundleen board packet",
  description:
    "What an HOA board or community manager needs for an agenda packet or an attorney’s review: what Bundleen is, the main terms of the agreement, the announcement residents would receive and a sample insurance certificate.",
  agreementNotice:
    "This packet is a summary. The signed Bundleen Community Service Agreement controls. Bundleen sends it to your association with your community’s name, dates and details filled in.",
};

export const boardPacketSections: BoardPacketSection[] = [
  {
    id: "overview",
    title: "One-page overview",
    summary: "What Bundleen is, and what the HOA is asked to do.",
    blocks: [
      { kind: "paragraph", text: "Bundleen groups neighbors who want the same recurring home service, such as pool care or a gardener, so one insured local provider can serve them on the same streets. When the group reaches the next size band, the price drops for every home in it." },
      { kind: "paragraph", text: "Residents choose whether to join. The provider sells the service, and Bundleen handles sign-ups, scheduling, card payments and questions. Bringing Bundleen to the community has no cost to the association." },
      { kind: "list", heading: "What the HOA does", items: ["Approve the agreement, with its initial 90-day term, at a board meeting and name a representative.", "Approve the announcement to residents. Bundleen prepares it; your representative reviews and approves the wording.", "Confirm the community’s access rules for contractors."] },
      {
        kind: "list",
        heading: "What the HOA does not do",
        items: [
          "Choose or hire a provider. Each resident decides whether to join, and contracts with the provider for their own home.",
          "Hand Bundleen a full resident roster. Residents sign up from the announcement. The manager can also invite individual residents by email so they can join.",
          "Handle billing. Residents pay for the services they choose; the association does not collect or pay for residents’ services.",
          "Handle complaints. Bundleen answers resident questions and service problems.",
        ],
      },
    ],
  },
  {
    id: "service-agreement",
    title: "Bundleen Community Service Agreement",
    summary: "The main terms of the agreement between your association and BidBundle, Inc., doing business as Bundleen.",
    blocks: [
      {
        kind: "list",
        heading: "The initial term",
        items: [
          "Term: an initial 90 days from the start date in the agreement. It ends by itself unless both sides sign an extension.",
          "Cost: the association pays nothing. It promises no minimum number of homes, and it receives no share of revenue and no referral payment.",
          "Services: routine weekly pool care and routine gardening at individually owned homes. Repairs, construction, tree work, pesticides and common-area work are not part of it.",
          "Ending early: either side can end the agreement with 15 days’ written notice. Unsafe work, or a lapsed license or insurance, stops at once.",
        ],
      },
      {
        kind: "list",
        heading: "Who is responsible for what",
        items: [
          "The provider sells the service and makes its own contract with each resident. Neither the association nor Bundleen is the seller.",
          "Bundleen checks and presents providers, signs up residents and charges their cards as the provider’s payment agent.",
          "The association does not choose a provider for residents, award contracts or guarantee services. Each resident decides whether to join with the named provider.",
          "The association does not give Bundleen a membership list. Residents give their own information.",
        ],
      },
      {
        kind: "list",
        heading: "Protection",
        items: [
          "Indemnity: each side covers third-party claims to the extent its own negligence, willful misconduct or breach caused them. The agreement sets limits on each side’s liability.",
          "Provider’s promise: each provider also signs a promise that covers the association for the provider’s own fault. The association can enforce it directly.",
          "Insurance: each provider carries general liability, workers’ compensation as the law requires, employer’s liability, and commercial auto where vehicles are used. Its general liability policy names the association as an additional insured. The agreement lists the limits.",
        ],
      },
      { kind: "paragraph", text: "The board approves the agreement at a meeting held as the law and your governing documents require, and names a representative. The agreement includes a sample board resolution." },
    ],
  },
  {
    id: "resident-announcement",
    title: "Sample resident announcement",
    summary: "The one announcement the board is asked to approve.",
    blocks: [
      { kind: "paragraph", text: "Sample wording. Bundleen tailors it to your community; nothing is sent until your representative approves it in writing." },
      {
        kind: "quote",
        lines: [
          "Subject: An optional home services program for [Community name] residents",
          "Dear neighbors,",
          "The board has agreed to let Bundleen tell you about an optional resident program for recurring home services, starting with pool care and a gardener.",
          "This is an optional resident program, not an HOA vendor contract. The association is not hiring a provider and does not handle billing or service questions. If you join, you make your own agreement with the provider, and Bundleen charges your card for the provider after completed visits.",
          "Neighbors who choose the same service are grouped, and the price for every home drops when the group reaches the next size band. Insured local providers quote one price per group size.",
          "You see the provider’s name, the work and the full price before you decide. To learn more or sign up, visit [community link]. Questions go to Bundleen at [support contact], not to the HOA or the management company.",
          "— The [Community name] Board",
        ],
      },
    ],
  },
  {
    id: "insurance-certificate",
    title: "Sample insurance certificate",
    summary: "What the board should expect to see from each participating provider.",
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
];
