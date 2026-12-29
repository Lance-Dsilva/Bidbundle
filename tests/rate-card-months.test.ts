import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/server/db", () => ({ db: {} }));
import { assertBillable, countOpensOn, highestMonthlyCapCents, homeMonthlyCapCents, homeMonthVisits, homeProviderCents, homeVisitDates, nextRouteDay } from "@/lib/server/rate-card-months";
import { getServiceTemplate } from "@/lib/service-templates/catalog";
import { pricedQuestions, type RateCard } from "@/lib/service-templates/schema";

const pool = { template: getServiceTemplate("pool_care")!, rateCard: { serviceKey: "pool_care", tierCents: { "3_5": 17_000, "6_9": 15_500, "10_19": 13_500, "20_plus": 11_500 }, adjustmentCents: { pool_size: { large: 2_500 }, spa: { yes: 1_500 } } } as RateCard };
const gardener = getServiceTemplate("gardener")!;
const garden = { template: gardener, rateCard: { serviceKey: "gardener", tierCents: { "3_5": 6_000, "6_9": 5_500, "10_19": 5_000, "20_plus": 4_500 },
  adjustmentCents: Object.fromEntries(pricedQuestions(gardener).map((question) => [question.key, Object.fromEntries(question.answers.filter((answer) => !answer.baseline).map((answer) => [answer.key, 500]))])) } as RateCard };
const base = Object.fromEntries(gardener.priceQuestions.map((question) => [question.key, question.answers.find((answer) => answer.baseline)!.key]));
const plain = { pool_size: "standard", spa: "no" };

describe("rate-card months (#122 part 3)", () => {
  it("charges the first tier to one or two homes and caps a month at that price", () => {
    expect([1, 2, 5, 6, 10, 20].map((homes) => homeProviderCents(pool, homes, plain))).toEqual([17_000, 17_000, 17_000, 15_500, 13_500, 11_500]);
    expect(homeMonthlyCapCents(pool, { pool_size: "large", spa: "yes" })).toBe(21_000);
    expect(highestMonthlyCapCents(pool)).toBe(21_000);
  });

  it("caps a per-visit home at the most visits its frequency can put in a month", () => {
    const cap = (frequency: string) => homeMonthlyCapCents(garden, { ...base, frequency });
    expect(["weekly", "every_2_weeks", "monthly"].map(cap)).toEqual([30_000, 18_000, 6_000]);
    expect(highestMonthlyCapCents(garden)).toBeGreaterThan(30_000);
    expect(() => cap("hourly")).toThrow("how often");
  });

  it("starts a home on the next route day and never before the first service date", () => {
    expect(nextRouteDay("2027-02-02", "2027-01-20")).toBe("2027-02-02");
    expect(nextRouteDay("2027-02-02", "2027-02-02")).toBe("2027-02-02");
    expect(nextRouteDay("2027-02-02", "2027-02-03")).toBe("2027-02-09");
  });

  it("picks each frequency's route days", () => {
    const march = ["2027-03-02", "2027-03-09", "2027-03-16", "2027-03-23", "2027-03-30"];
    expect(homeVisitDates(march, "2027-03", "2027-02-09", "weekly")).toEqual(march);
    expect(homeVisitDates(march, "2027-03", "2027-02-09", "every_2_weeks")).toEqual(["2027-03-09", "2027-03-23"]);
    expect(homeVisitDates(march, "2027-03", "2027-02-09", "monthly")).toEqual(["2027-03-09"]);
    expect(homeVisitDates(march, "2027-03", "2027-02-09", "every_2_months")).toEqual([]);
    expect(homeVisitDates(march, "2027-03", "2026-12-29", "quarterly")).toEqual(["2027-03-23"]); // fifth week moves to the fourth
    expect(homeVisitDates(march, "2027-03", "2027-03-30", "monthly")).toEqual(["2027-03-30"]);
  });

  it("splits a monthly price over all route days, so a five-visit month costs the same", () => {
    const plan = { id: "p", agreementId: "a", anchorDate: "2027-02-02", cadenceDays: 7, timezone: "America/Los_Angeles", monthlyPriceCents: 21_000 };
    const visits = homeMonthVisits(plan, pool, "2027-03", 6, "2027-02-02", plain);
    expect(visits).toHaveLength(5);
    expect(visits.reduce((sum, visit) => sum + visit.allocatedCents, 0)).toBe(15_500);
  });

  it("counts homes 7 days before the month, or before the first visit in the first month", () => {
    expect(countOpensOn({ anchorDate: "2027-02-10" }, "2027-02")).toBe("2027-02-03");
    expect(countOpensOn({ anchorDate: "2027-02-10" }, "2027-03")).toBe("2027-02-22");
  });

  it("refuses services this schedule cannot bill", () => {
    expect(() => assertBillable({ ...pool.template, frequency: { ...pool.template.frequency, cadence: "monthly" } } as never)).toThrow("not available");
  });
});
