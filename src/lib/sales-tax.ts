/**
 * Sales tax on standard services, per state and service (#145).
 *
 * A service has a rule only once its tax treatment in that state is known. With
 * no rule, no provider can be presented there, so a resident never sees a $0.00
 * tax line that nobody checked. Every rule so far is "not taxed". A taxed service
 * needs the tax added to the quote and the bill first.
 */
export type SalesTaxRule = { taxable: false; basis: string; source: string };

const RULES: Record<string, Record<string, SalesTaxRule>> = {
  CA: {
    // Holds while the provider supplies the chemicals within the monthly price.
    pool_care: {
      taxable: false,
      basis: "A pool service is the consumer of the chemicals it uses for a monthly charge.",
      source: "https://cdtfa.ca.gov/lawguides/vol2/suta/515-1320.html",
    },
    // Holds while planting and other goods sold to the resident stay out of scope.
    gardener: {
      taxable: false,
      basis: "Mowing, trimming and weeding are a service. The provider is the consumer of the supplies it uses along the way.",
      source: "https://cdtfa.ca.gov/lawguides/vol1/sutr/1501.html",
    },
  },
};

const STATE_NAMES: Record<string, string> = { CALIFORNIA: "CA" };

export function salesTaxRule(region: string | null | undefined, serviceKey: string | null | undefined): SalesTaxRule | null {
  const state = (region ?? "").trim().toUpperCase();
  const rules = RULES[STATE_NAMES[state] ?? state];
  return (serviceKey && rules && Object.hasOwn(rules, serviceKey) && rules[serviceKey]) || null;
}

/** Whether any state has a rule for this service. Without one, no provider can be presented anywhere. */
export const servicePresentable = (serviceKey: string) => Object.keys(RULES).some((state) => salesTaxRule(state, serviceKey) !== null);

export const NO_TAX_RULE = "Sales tax for this service is not set up in this HOA’s state yet, so no provider can be presented.";
