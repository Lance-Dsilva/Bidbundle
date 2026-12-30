// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

/** #142: residents write notes for every provider, and notes only one service's provider sees. */
const api = vi.hoisted(() => ({ calls: [] as Array<{ path: string; body: unknown }>, services: [] as unknown[] }));
vi.mock("@/lib/api", () => ({
  ApiError: class extends Error {},
  apiFetch: async (path: string, init?: { body?: string }) => {
    if (init?.body) { api.calls.push({ path, body: JSON.parse(init.body) }); return { ok: true }; }
    return { home: { label: "12 Maple Ct", accessNotes: "Gate 4417", services: api.services }, available: true };
  },
}));
import { HomeAccessNotesCard } from "@/components/homeowner/HomeAccessNotesCard";

afterEach(() => { cleanup(); api.calls = []; });

it("saves the notes of one service beside the home's", async () => {
  api.services = [{ serviceKey: "gardener", name: "Gardening", notes: null }, { serviceKey: "pool_care", name: "Pool care", notes: "Pump by the shed" }];
  render(<HomeAccessNotesCard />);
  expect(((await screen.findByLabelText("Only for pool care")) as HTMLTextAreaElement).value).toBe("Pump by the shed");
  fireEvent.change(screen.getByLabelText("Only for gardening"), { target: { value: "Skip the roses" } });
  fireEvent.click(screen.getByRole("button", { name: "Save notes" }));
  await screen.findByText("Access notes saved.");
  expect(api.calls).toEqual([{ path: "/homeowner/access-notes", body: { accessNotes: "Gate 4417", serviceNotes: { gardener: "Skip the roses", pool_care: "Pump by the shed" } } }]);
});

it("shows only the home's notes when there are no standard services", async () => {
  api.services = [];
  render(<HomeAccessNotesCard />);
  await screen.findByLabelText("Home access notes");
  expect(screen.queryByText("Your other providers do not see this.")).toBeNull();
});
