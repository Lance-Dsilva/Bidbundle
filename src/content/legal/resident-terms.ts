/**
 * What a resident accepts when joining a service (#146): the provider's service
 * contract (Part A) and Bundleen's platform terms (Part B). The wording is the
 * "Bundleen resident terms" contract document. Any change to it needs a new
 * version, because each sign-up records the version that was accepted.
 */
export const RESIDENT_TERMS_VERSION = "2026-12-30.2";
/**
 * Residents hear about a change at least 30 days before it starts (B6.2). Set this
 * when a new version is decided: the daily job tells every enrolled resident once,
 * and the terms page shows it. On `effectiveOn`, change the text and
 * RESIDENT_TERMS_VERSION, and set this back to null.
 */
export type ResidentTermsChange = { version: string; announcedOn: string; effectiveOn: string; summary: string };
export const UPCOMING_RESIDENT_TERMS: ResidentTermsChange | null = null;
export const TERMS_NOTICE_DAYS = 30;

export const RESIDENT_TERMS_PATH = "/terms/residents";

export type TermsPart = { title: string; sections: { heading: string; clauses: string[] }[] };

const PARTS: TermsPart[] = [
  {
    title: "Part A: Service contract with your provider",
    sections: [
      {
        heading: "A1. Who this contract is with",
        clauses: [
          "A1.1 This contract is between you and {seller} (“Provider”). The Provider sells you the service and is responsible to you for the work.",
          "A1.2 Bundleen is the platform you signed up on. It is a payment agent for the Provider, not the seller. Your homeowners association is not a party and does not guarantee the service."
        ]
      },
      {
        heading: "A2. The service",
        clauses: [
          "A2.1 Your order summary lists your home, the service, what each visit includes, how often visits happen and your start date. It is part of this contract.",
          "A2.2 The service is routine upkeep only. Weekly pool care does not include equipment repair, filter deep cleaning, green-pool recovery, draining, acid washing or restricted chemicals. Gardener service does not include tree work, trimming that needs a ladder, irrigation, planting, cleanup of an overgrown yard, fertilizing, weed killer or other pesticides.",
          "A2.3 If you need other work, you find and hire a properly licensed business yourself. The Provider will not quote or do that work through Bundleen.",
          "A2.4 The Provider will do the work with reasonable care and skill, using its own employees."
        ]
      },
      {
        heading: "A3. Price and payment",
        clauses: [
          "A3.1 Your order summary shows one full monthly price. It is the Provider’s price plus Bundleen’s fee and any tax. There are no other mandatory charges.",
          "A3.2 Group price. Your price depends on how many homes in your community have the service. If the group reaches the next size, we tell you the lower price and when it starts. It starts in the first month that begins at least 7 days, and no more than 30 days, after that notice.",
          "A3.3 No increases during your community’s initial 90-day term. After that term, your price can rise only up to the maximum in your order summary. You get notice at least 7 and no more than 30 days before it starts, with how to cancel. A price above the maximum needs your new consent.",
          "A3.4 Bundleen collects your payment for the Provider. When Bundleen receives your payment, you have paid the Provider that amount. The Provider cannot ask you to pay it again, even if Bundleen does not pass it on.",
          "A3.5 You pay only for completed visits."
        ]
      },
      {
        heading: "A4. Cancelling",
        clauses: [
          "A4.1 You can cancel at any time, online, in your Bundleen account. It takes effect at once. There is no fee and no notice period. You owe only for visits completed before you cancelled. If a crew is already at your home, you owe for that visit if it is completed.",
          "A4.2 This is in addition to any other cancellation right the law gives you."
        ]
      },
      {
        heading: "A5. If something is wrong",
        clauses: [
          "A5.1 Please report a problem within 72 hours after the visit, in your account or by email. A photo helps. This is a request, not a deadline. You keep every legal right, including for injury, property damage and defects you find later.",
          "A5.2 If a visit was missed or not done as described, the Provider will redo it within 7 days or refund it, as you prefer.",
          "A5.3 If the work caused damage or injury, tell the Provider and Bundleen as soon as you can."
        ]
      },
      {
        heading: "A6. Your part",
        clauses: [
          "A6.1 Give correct access details, keep pets secured, make gates safe to use and tell the Provider about hazards.",
          "A6.2 You confirm that you own the home or have the right to order this service and let the Provider in. If you rent, you confirm that you have the owner’s permission where it is needed. The service does not cover common areas.",
          "A6.3 If the Provider cannot get in or cannot work safely, you are not charged for that visit."
        ]
      },
      {
        heading: "A7. Ending and disputes",
        clauses: [
          "A7.1 The Provider may end this contract with at least 30 days’ notice, or stop at once for a safety risk or an unpaid bill you were told about.",
          "A7.2 If another provider takes over, you must accept its contract before it starts.",
          "A7.3 California law governs. Either side may use small claims court or another state court in the county where the home is. Nothing here limits responsibility that the law does not allow a business to limit."
        ]
      }
    ]
  },
  {
    title: "Part B: Bundleen platform terms",
    sections: [
      {
        heading: "B1. Who we are",
        clauses: [
          "B1.1 These terms are between you and BidBundle, Inc., doing business as Bundleen (“Bundleen”, “we”). We run the platform, organize the group price, charge your card for the Provider and help solve problems.",
          "B1.2 We do not sell or perform the service. We are responsible for our own conduct, including our platform, our billing, what we tell you and how we handle your information.",
          "B1.3 We check each Provider’s required licenses, insurance and business details before it takes orders. We do not supervise its work."
        ]
      },
      {
        heading: "B2. Billing",
        clauses: [
          "B2.1 Your service renews every month until you cancel. After each month ends, and at least 72 hours after that month’s last completed visit, we charge your saved card for the visits completed that month.",
          "B2.2 We make the charge as the Provider’s payment agent. Your card statement will show Bundleen. Your receipt names the Provider as the seller and lists each visit, the Provider’s price, our fee and any tax.",
          "B2.3 We do not charge you when you join, or for a missed, skipped or cancelled visit. If a payment fails, we tell you, and visits may pause until it is paid. There are no late fees.",
          "B2.4 Once a year we remind you what service you have, how often and how much you are charged, and how to cancel."
        ]
      },
      {
        heading: "B3. Cancelling and refunds",
        clauses: [
          "B3.1 Cancelling in your account ends your service with the Provider at once. You can also email support@bundleen.com. You can pause and restart online, and you are not charged while paused.",
          "B3.2 Send complaints and refund requests to us. We pass them to the Provider, help reach a solution and send approved refunds to your card. If we made a billing mistake, we correct it ourselves."
        ]
      },
      {
        heading: "B4. Your information",
        clauses: [
          "B4.1 We share with your Provider only what it needs for your visits, such as your address, service details and access notes. We encrypt stored access notes, limit and log who sees them, and delete them about 30 days after your home’s last service ends.",
          "B4.2 Providers may take before and after photos of the work area as proof of a visit.",
          "B4.3 We do not sell your information or give your association your payment, access or household details. Our privacy policy on bundleen.com explains the rest."
        ]
      },
      {
        heading: "B5. Membership",
        clauses: [
          "B5.1 Homeowners and renters may join. Each home can have one membership for each service, paid with the card of the person who joins. If you move out, please cancel. A membership does not pass to the next person in the home.",
          "B5.2 We may stop service at once if a Provider loses a required license or insurance, or for a safety risk. You owe nothing for visits that do not happen.",
          "B5.3 If your association ends its program with us, we tell you, and you may keep your service or cancel it."
        ]
      },
      {
        heading: "B6. Our responsibility",
        clauses: [
          "B6.1 We are not responsible for losses that neither of us could reasonably have expected when you joined. We do not limit our responsibility for injury or damage we cause, for fraud, or for anything the law does not let us limit.",
          "B6.2 We tell you about any change to these terms at least 30 days before it starts. Price changes follow A3.",
          "B6.3 California law governs. Please contact us first. Either of us may use small claims court or another state court in the county where your home is. These terms do not require arbitration."
        ]
      }
    ]
  }
];

/** The terms with the seller's name filled in. */
export function residentTerms(seller: string): TermsPart[] {
  return PARTS.map((part) => ({ ...part, sections: part.sections.map((section) => ({ ...section, clauses: section.clauses.map((clause) => clause.replace("{seller}", () => seller)) })) }));
}
