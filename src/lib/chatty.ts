export const functionNames = [
  "compare_bids",
  "compare_starts",
  "explain_cost",
  "draft_board_note",
] as const;
export type FunctionName = (typeof functionNames)[number];
export type Offer = { provider: string; monthly: number; startDay: number };
export type Widget = {
  kind: FunctionName;
  offers: Offer[];
  homes: number;
  months: number;
  premium: number;
  earlier: string;
  days: number;
  note: string;
};
export type ChattyReply = {
  question: string;
  answer: string;
  widget: Widget | null;
  requestId: string;
};

export function makeWidget(kind: FunctionName, offers: Offer[]): Widget {
  if (offers.length !== 2) throw new Error("The sample requires two offers.");
  const [early, late] = [...offers].sort((a, b) => a.startDay - b.startDay);
  const homes = 20,
    months = 3;
  const premium = (early.monthly - late.monthly) * homes;
  const days = late.startDay - early.startDay;
  const note = `Both bids cover weekly pool care for ${homes} homes. ${early.provider} proposes January ${early.startDay} at $${early.monthly} per home per month. ${late.provider} proposes January ${late.startDay} at $${late.monthly}. Starting ${days} days earlier changes the group price by $${premium} per month, or $${premium * months} over the agreement.`;
  return {
    kind,
    offers,
    homes,
    months,
    premium,
    earlier: early.provider,
    days,
    note,
  };
}
