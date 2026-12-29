/** Ready-made invite text with real numbers only (#120). */
export type InvitePrice = {
  homesNeeded: number; fromCents: number; toCents: number;
  /** "per month", "per visit" … */
  unit: string;
  /** The amounts are for the inviter's own home; other homes' options can cost more or less. */
  myHomeOnly: boolean;
};
export type NeighborInvite = { url: string; service: string; message: string };

const money = (cents: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);
const moreHomes = (count: number) => count === 1 ? "1 more home in our community joins" : `${count} more homes in our community join`;

export function neighborInviteMessage({ service, price, url }: { service: string; price: InvitePrice | null; url: string }): string {
  const joined = `I joined ${service.toLowerCase()} through Bundleen.`;
  if (!price) return `${joined} See the service and join here: ${url}`;
  const drop = price.myHomeOnly
    ? `the group price drops for all of us. For my home it goes from ${money(price.fromCents)} to ${money(price.toCents)} ${price.unit}`
    : `the price drops from ${money(price.fromCents)} to ${money(price.toCents)} ${price.unit} for all of us`;
  return `${joined} If ${moreHomes(price.homesNeeded)}, ${drop}: ${url}`;
}

/** Shared from the price page, before anyone joins. */
export function priceInviteMessage({ communityName, service, homesNeeded, toCents, unit, url }: { communityName: string; service: string; homesNeeded: number; toCents: number; unit: string; url: string }): string {
  return `If ${homesNeeded === 1 ? "1 more home" : `${homesNeeded} more homes`} in ${communityName} ${homesNeeded === 1 ? "joins" : "join"} ${service.toLowerCase()} on Bundleen, the price drops to ${money(toCents)} ${unit} for a standard home. See prices for your address: ${url}`;
}
