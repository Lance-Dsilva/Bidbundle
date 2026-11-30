// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
const m = vi.hoisted(() => ({ user: vi.fn() }));
vi.mock("@clerk/nextjs", () => ({ useUser: m.user }));
import { AnonymousObservation } from "@/components/analytics/AnonymousObservation";
import {
  AnonymousConsent,
  LinkedBrowserConsent,
} from "@/components/analytics/AnonymousConsent";
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
beforeEach(() => m.user.mockReturnValue({ isLoaded: true, isSignedIn: false }));
it("does not collect before opt-in; collects currently visible page after explicit grant", async () => {
  let allowed = false;
  const fetch = vi.fn(async (_url: unknown, options?: RequestInit) =>
    Response.json(options?.method ? { ok: true } : { enabled: true, allowed }),
  );
  vi.stubGlobal("fetch", fetch);
  render(
    <AnonymousObservation
      context={{ kind: "invitation", invitationId: "invite" }}
    />,
  );
  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
  expect(fetch.mock.calls.filter((c) => c[1]?.method)).toHaveLength(0);
  allowed = true;
  await act(async () =>
    window.dispatchEvent(new Event("bundleen-analytics-consent")),
  );
  await waitFor(() =>
    expect(fetch.mock.calls.filter((c) => c[1]?.method)).toHaveLength(1),
  );
  const body = JSON.parse(
    String(fetch.mock.calls.find((c) => c[1]?.method)?.[1]?.body),
  );
  expect(body).toEqual({
    action: "observe",
    context: { kind: "invitation", invitationId: "invite" },
  });
});
it("hidden pages and authenticated sessions never append anonymous observations", async () => {
  const fetch = vi.fn(async () => Response.json({ allowed: true }));
  vi.stubGlobal("fetch", fetch);
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  const r = render(
    <AnonymousObservation
      context={{ kind: "invitation", invitationId: "invite" }}
    />,
  );
  expect(fetch).not.toHaveBeenCalled();
  r.unmount();
  m.user.mockReturnValue({ isLoaded: true, isSignedIn: true });
  render(
    <AnonymousObservation
      context={{ kind: "invitation", invitationId: "invite" }}
    />,
  );
  expect(fetch).not.toHaveBeenCalled();
});
it("explicit browser choice and separate link are not automatic", async () => {
  const fetch = vi.fn(async (_url: unknown, options?: RequestInit) =>
    Response.json(
      options?.method
        ? { ok: true }
        : { enabled: true, allowed: false, linkable: true },
    ),
  );
  vi.stubGlobal("fetch", fetch);
  render(<AnonymousConsent />);
  await screen.findByText("Allow browser analytics");
  expect(fetch.mock.calls.filter((c) => c[1]?.method)).toHaveLength(0);
  fireEvent.click(screen.getByText("Allow browser analytics"));
  await screen.findByText("Browser analytics preferences");
  expect(
    JSON.parse(String(fetch.mock.calls.find((c) => c[1]?.method)?.[1]?.body)),
  ).toEqual({ action: "allow" });
  cleanup();
  fetch.mockClear();
  render(<LinkedBrowserConsent accountAllowed={false} canLink />);
  const link = await screen.findByText("Link this browser’s earlier activity");
  expect(link).toBeDisabled();
  expect(fetch.mock.calls.filter((c) => c[1]?.method)).toHaveLength(0);
  expect(screen.getByText(/shared browser/i)).toBeTruthy();
});
it("unmount while preference fetch is pending prevents observation", async () => {
  let finish: (r: Response) => void = () => {};
  const fetch = vi.fn(
    () =>
      new Promise<Response>((resolve) => {
        finish = resolve;
      }),
  );
  vi.stubGlobal("fetch", fetch);
  const r = render(
    <AnonymousObservation
      context={{ kind: "invitation", invitationId: "invite" }}
    />,
  );
  r.unmount();
  await act(async () => finish(Response.json({ allowed: true })));
  expect(fetch).toHaveBeenCalledTimes(1);
});

it("keeps withdrawal available for existing browser consent when export is disabled", async () => {
  const fetch = vi.fn(async (_url: unknown, options?: RequestInit) =>
    Response.json(
      options?.method
        ? { ok: true }
        : { enabled: false, allowed: true, linkable: true },
    ),
  );
  vi.stubGlobal("fetch", fetch);
  render(<AnonymousConsent />);
  fireEvent.click(await screen.findByText("Browser analytics preferences"));
  expect(screen.getByText("Allow browser analytics")).toBeDisabled();
  fireEvent.click(screen.getByText("Decline or withdraw"));
  await waitFor(() =>
    expect(
      fetch.mock.calls.some((c) => c[1]?.body === '{"action":"withdraw"}'),
    ).toBe(true),
  );
});
