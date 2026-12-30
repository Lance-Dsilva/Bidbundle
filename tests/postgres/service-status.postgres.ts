import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { db } from "@/lib/server/db";
import { currentServices, setServiceStatus } from "@/lib/server/service-status";

afterAll(() => db.$disconnect());
const status = async (key: string) => (await currentServices()).find((service) => service.key === key)?.status;

describe("service status in PostgreSQL (#135)", () => {
  it("saves a status, records who changed it, and falls back to the file for the others", async () => {
    const id = randomUUID();
    const admin = await db.user.create({ data: { clerkUserId: `status-${id}`, email: `${id}@example.test`, fullName: "Admin", role: "admin" } });
    expect(await status("pest_control")).toBe("coming_soon");
    await setServiceStatus(admin.id, "pest_control", "launching");
    await setServiceStatus(admin.id, "pest_control", "live");
    expect(await status("pest_control")).toBe("live");
    expect(await status("pool_care")).toBe("launching");
    const audits = await db.adminAuditLog.findMany({ where: { actorUserId: admin.id }, orderBy: { createdAt: "asc" } });
    expect(audits.map((row) => [row.action, row.targetType, row.targetId, row.metadata])).toEqual([
      ["service_status_changed", "catalog_service", "pest_control", { previousStatus: "default", nextStatus: "launching" }],
      ["service_status_changed", "catalog_service", "pest_control", { previousStatus: "launching", nextStatus: "live" }],
    ]);
    await expect(db.serviceCatalogStatus.create({ data: { serviceKey: "pool_care", status: "open", updatedByUserId: admin.id } })).rejects.toThrow();
  });
});
