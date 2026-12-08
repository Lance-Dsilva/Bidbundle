/**
 * The recurring-service templates, stored as data (#121). Adding a service means
 * adding an entry to src/content/service-templates.json; every entry is checked
 * against the shared schema when this module loads, so a bad entry fails tests
 * and the build rather than reaching residents.
 */
import raw from "@/content/service-templates.json";
import { serviceTemplateSchema, type ServiceTemplate } from "@/lib/service-templates/schema";

function load(entries: unknown): readonly ServiceTemplate[] {
  const templates = serviceTemplateSchema.array().min(1).parse(entries);
  const keys = templates.map((template) => template.serviceKey);
  if (new Set(keys).size !== keys.length) throw new Error("Service template keys must be unique");
  return Object.freeze(templates);
}

export const SERVICE_TEMPLATES = load(raw);

export function getServiceTemplate(serviceKey: string): ServiceTemplate | undefined {
  return SERVICE_TEMPLATES.find((template) => template.serviceKey === serviceKey);
}
