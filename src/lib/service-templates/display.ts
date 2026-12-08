/**
 * A template as people see it (#122): name, scope, frequency and the options a
 * provider prices. Safe for the browser; built from the request's frozen
 * snapshot on the server, never from the live catalog.
 */
import { serviceTemplateSchema, type ServiceTemplate } from "@/lib/service-templates/schema";

const CADENCE_LABELS: Record<ServiceTemplate["frequency"]["cadence"], string> = {
  weekly: "Weekly",
  every_2_weeks: "Every 2 weeks",
  monthly: "Monthly",
  every_2_months: "Every 2 months",
  quarterly: "Every 3 months",
};
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function cadenceLabel(template: ServiceTemplate) {
  const season = template.frequency.season;
  return `${CADENCE_LABELS[template.frequency.cadence]}, ${season === "year_round" ? "year-round" : `${MONTHS[season.startMonth - 1]} to ${MONTHS[season.endMonth - 1]}`}`;
}

export type ServiceTemplateDisplay = {
  serviceKey: string;
  displayName: string;
  scope: string[];
  notIncluded: string[];
  cadenceLabel: string;
  priceUnit: ServiceTemplate["priceUnit"];
  /** Every non-baseline answer a provider prices, in template order. */
  options: Array<{ questionKey: string; answerKey: string; label: string }>;
};

export function templateDisplay(template: ServiceTemplate): ServiceTemplateDisplay {
  return {
    serviceKey: template.serviceKey,
    displayName: template.displayName,
    scope: [...template.scope],
    notIncluded: [...template.notIncluded],
    cadenceLabel: cadenceLabel(template),
    priceUnit: template.priceUnit,
    options: template.priceQuestions.flatMap((question) => question.answers
      .filter((answer) => !answer.baseline)
      .map((answer) => ({ questionKey: question.key, answerKey: answer.key, label: `${question.label}: ${answer.label}` }))),
  };
}

/** For serializers: a stored snapshot that does not parse shows nothing rather than guessing. */
export function snapshotDisplay(snapshot: unknown): ServiceTemplateDisplay | null {
  const parsed = serviceTemplateSchema.safeParse(snapshot);
  return parsed.success ? templateDisplay(parsed.data) : null;
}

export const PRICE_UNIT_LABELS: Record<ServiceTemplate["priceUnit"], string> = {
  per_home_per_month: "per home per month",
  per_home_per_visit: "per home per visit",
};
