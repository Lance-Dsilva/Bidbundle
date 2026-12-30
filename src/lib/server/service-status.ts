import "server-only";

import { PHASE_PRODUCTION_BUILD } from "next/constants";

import { recordAudit } from "@/lib/server/audit";
import { db } from "@/lib/server/db";
import { HoaWorkflowError } from "@/lib/server/hoa";
import { CATALOG_SERVICES, type CatalogService, type ServiceStatus } from "@/lib/service-interest";
import { getServiceTemplate } from "@/lib/service-templates/catalog";

/** The public services with the status an administrator last chose (#135), else the one in service-catalog.json. */
export async function currentServices(): Promise<CatalogService[]> {
  const rows = await db.serviceCatalogStatus.findMany({ select: { serviceKey: true, status: true } });
  const chosen = new Map(rows.map((row) => [row.serviceKey, row.status as ServiceStatus]));
  return CATALOG_SERVICES.map((service) => ({ ...service, status: chosen.get(service.key) ?? service.status }));
}

/**
 * For the homepage, which is built once and refreshed. A build without a
 * database shows the file's statuses; later failures throw, so the last good
 * page stays up instead of quietly showing old statuses.
 */
export async function homepageServices(): Promise<CatalogService[]> {
  try {
    return await currentServices();
  } catch (error) {
    if (process.env.NEXT_PHASE !== PHASE_PRODUCTION_BUILD) throw error;
    console.warn("[service-status] No database during the build; the homepage uses the default statuses.");
    return CATALOG_SERVICES;
  }
}

export async function comingSoonServices() {
  return (await currentServices()).filter((service) => service.status === "coming_soon").map(({ key, name }) => ({ key, name, comingSoon: true }));
}

/** A service can open only once its scope and prices are defined, because its card describes both. */
export const canLaunch = (serviceKey: string) => Boolean(getServiceTemplate(serviceKey));

export async function setServiceStatus(adminId: string, serviceKey: string, status: ServiceStatus): Promise<CatalogService[]> {
  if (!CATALOG_SERVICES.some((service) => service.key === serviceKey)) throw new HoaWorkflowError("That service does not exist.", 404);
  if (status !== "coming_soon" && !canLaunch(serviceKey)) throw new HoaWorkflowError("This service has no scope or price questions yet, so it can only be coming soon.", 409);
  await db.$transaction(async (tx) => {
    const before = await tx.serviceCatalogStatus.findUnique({ where: { serviceKey } });
    await tx.serviceCatalogStatus.upsert({ where: { serviceKey }, create: { serviceKey, status, updatedByUserId: adminId }, update: { status, updatedByUserId: adminId, updatedAt: new Date() } });
    await recordAudit(tx, { actorUserId: adminId, action: "service_status_changed", targetType: "catalog_service", targetId: serviceKey, metadata: { previousStatus: before?.status ?? "default", nextStatus: status } });
  });
  return currentServices();
}
