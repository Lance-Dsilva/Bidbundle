// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** #135: an administrator changes a service's homepage status without a code change. */
const state = vi.hoisted(() => ({ rows: [] as Array<{ serviceKey: string; status: string }>, fail: false, audits: [] as unknown[], gate: vi.fn(), refresh: vi.fn(), revalidate: vi.fn(), api: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: state.refresh }) }));
vi.mock("next/cache", () => ({ revalidatePath: state.revalidate }));
vi.mock("@/lib/api", () => ({ apiFetch: state.api }));
vi.mock("@/lib/server/audit", () => ({ recordAudit: async (_tx: unknown, entry: unknown) => { state.audits.push(entry); } }));
vi.mock("@/lib/server/admin-api", async (original) => ({ ...await original<object>(), requireAdminMutation: state.gate }));
vi.mock("@/lib/server/db", () => {
  const tx = { serviceCatalogStatus: {
    findMany: async () => { if (state.fail) throw new Error("database down"); return state.rows; },
    findUnique: async ({ where }: { where: { serviceKey: string } }) => state.rows.find((row) => row.serviceKey === where.serviceKey) ?? null,
    upsert: async ({ where, update }: { where: { serviceKey: string }; update: { status: string } }) => { state.rows = [...state.rows.filter((row) => row.serviceKey !== where.serviceKey), { ...where, status: update.status }]; },
  } };
  return { db: { ...tx, $transaction: (fn: (client: typeof tx) => unknown) => fn(tx) } };
});
import { POST } from "@/app/api/admin/service-statuses/route";
import { GET as listServices } from "@/app/api/service-interest/route";
import { ServiceStatusList } from "@/components/admin/ServiceStatusList";
import { ServiceCatalog } from "@/components/marketing/ServiceCatalog";
import { comingSoonServices, currentServices, homepageServices } from "@/lib/server/service-status";
import { CATALOG_SERVICES } from "@/lib/service-interest";

const post = (body: unknown) => POST(new Request("https://bundleen.test/api/admin/service-statuses", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }));
beforeEach(() => { Object.assign(state, { rows: [], fail: false, audits: [] }); state.gate.mockReset().mockResolvedValue({ ok: true, user: { id: "admin" } }); state.api.mockReset().mockResolvedValue({}); state.revalidate.mockReset(); state.refresh.mockReset(); });
afterEach(() => { cleanup(); vi.unstubAllEnvs(); });

describe("service status", () => {
  it("shows a service as launching once an administrator changes it, and stops taking interest", async () => {
    expect((await comingSoonServices()).map((service) => service.key)).toContain("pest_control");
    expect((await post({ serviceKey: "pest_control", status: "launching" })).status).toBe(200);
    expect((await comingSoonServices()).map((service) => service.key)).not.toContain("pest_control");
    expect(state.revalidate).toHaveBeenCalledWith("/");
    expect(state.audits).toEqual([expect.objectContaining({ actorUserId: "admin", action: "service_status_changed", targetId: "pest_control", metadata: { previousStatus: "default", nextStatus: "launching" } })]);
    render(<ServiceCatalog services={await currentServices()} />);
    const card = screen.getByRole("heading", { name: "Pest & mosquito control" }).closest("li")!;
    expect(card).toHaveTextContent("Launching first in California"); expect(card).toHaveTextContent("Ants, spiders"); expect(card.querySelector("button")).toBeNull();
  });
  it("refuses other callers, unknown services and services without a scope", async () => {
    expect((await post({ serviceKey: "solar_cleaning", status: "live" })).status).toBe(409);
    expect((await post({ serviceKey: "roofing", status: "live" })).status).toBe(404);
    expect((await post({ serviceKey: "pool_care", status: "open" })).status).toBe(400);
    state.gate.mockResolvedValue({ ok: false, response: new Response(null, { status: 403 }) });
    expect((await post({ serviceKey: "pool_care", status: "live" })).status).toBe(403);
    expect(state.rows).toEqual([]); expect(state.revalidate).not.toHaveBeenCalled();
  });
  it("gives the public homepage the saved statuses, and an error rather than old ones", async () => {
    state.rows = [{ serviceKey: "pest_control", status: "live" }];
    const { services } = await (await listServices()).json();
    expect(services.find((service: { key: string }) => service.key === "pest_control")).toMatchObject({ status: "live", statusLabel: "Live" });
    state.fail = true;
    const failed = await listServices();
    expect(failed.status).toBe(503);
    expect(failed.headers.get("Cache-Control")).toBe("no-store");
  });
  it("uses the default statuses only in a build without a database", async () => {
    state.fail = true;
    await expect(homepageServices()).rejects.toThrow("database down");
    vi.stubEnv("NEXT_PHASE", "phase-production-build");
    expect(await homepageServices()).toBe(CATALOG_SERVICES);
  });
  it("lets the administrator pick a status only for services that are set up", async () => {
    render(<ServiceStatusList services={[{ key: "pest_control", name: "Pest control", status: "coming_soon", canLaunch: true }, { key: "pet_waste", name: "Pet waste", status: "coming_soon", canLaunch: false }]} />);
    expect(screen.queryByLabelText("Status of Pet waste")).toBeNull();
    const save = screen.getByRole("button", { name: "Save Pest control" }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Status of Pest control"), { target: { value: "live" } });
    fireEvent.click(save);
    expect(await screen.findByRole("status")).toHaveTextContent('now shows as "Live"');
    expect(JSON.parse(state.api.mock.calls[0][1].body)).toEqual({ serviceKey: "pest_control", status: "live" });
  });
});
