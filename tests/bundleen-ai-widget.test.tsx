// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BundleenAiWidget } from "@/components/ai/BundleenAiWidget";
import { installMatchMediaStub } from "./stubs/match-media";

const voice = vi.hoisted(() => ({ start: vi.fn(), stop: vi.fn(), status: "idle", error: null }));
vi.mock("@/hooks/useBundleenVoice", () => ({ useBundleenVoice: () => voice }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

function mockFetchOk() {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes("/api/ai/history")) {
      return new Response(JSON.stringify({ messages: [] }), { status: 200 });
    }
    return new Response(JSON.stringify({}), { status: 200 });
  });
}

describe("BundleenAiWidget", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.clearAllMocks();
    installMatchMediaStub(false); // desktop by default
    vi.stubGlobal("fetch", mockFetchOk());
  });

  afterEach(() => {
    cleanup();
    history.replaceState(null, "", "/");
    vi.unstubAllGlobals();
  });

  it("renders exactly one launcher and no panel until opened", () => {
    render(<BundleenAiWidget />);

    expect(screen.getAllByRole("button", { name: "Talk to Bundleen AI" })).toHaveLength(1);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    // Nothing should be fetched for a closed widget.
    expect(fetch).not.toHaveBeenCalled();
  });

  it("starts voice only on a deliberate click and exposes Stop, Cancel and Text", () => {
    render(<BundleenAiWidget />);
    const launcher = screen.getByRole("button", { name: "Talk to Bundleen AI" });
    fireEvent.focus(launcher);
    expect([...screen.getByRole("group").querySelectorAll("button")].map(node => node.textContent)).toEqual(["Stop", "Cancel", "Text"]);
    fireEvent.click(launcher);
    expect(voice.start).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: "Stop" }));
    expect(voice.stop).toHaveBeenCalledOnce();
    expect(launcher).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(voice.stop).toHaveBeenCalledTimes(2);
    expect(launcher).not.toBeVisible();
    const restore = screen.getByRole("button", { name: "Restore Bundleen AI" });
    expect(restore).toHaveFocus();
    fireEvent.click(restore);
    expect(launcher).toHaveFocus();
    expect(voice.start).toHaveBeenCalledOnce();
  });

  it("keeps the mascot hidden across a shell remount until explicitly restored", () => {
    const first = render(<BundleenAiWidget />);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    first.unmount();
    render(<BundleenAiWidget />);
    expect(screen.queryByRole("button", { name: "Talk to Bundleen AI" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Restore Bundleen AI" }));
    expect(screen.getByRole("button", { name: "Talk to Bundleen AI" })).toHaveFocus();
    expect(voice.start).not.toHaveBeenCalled();
  });

  it("keeps a saved bottom-right position reachable after a viewport resize", () => {
    localStorage.setItem("bundleen.ai.position.v1", JSON.stringify({ x: 4, y: 4 }));
    render(<BundleenAiWidget />);
    vi.stubGlobal("innerWidth", 320);
    vi.stubGlobal("innerHeight", 480);
    fireEvent(window, new Event("resize"));
    expect(screen.getByRole("button", { name: "Talk to Bundleen AI" }).parentElement).toHaveStyle({
      left: "248px", top: "408px",
    });
  });

  it.each(["mouse", "touch"])("moves by %s without starting voice, clamps and remembers position", pointerType => {
    const { unmount } = render(<BundleenAiWidget />);
    const launcher = screen.getByRole("button", { name: "Talk to Bundleen AI" });
    const pointer = { pointerType, pointerId: 2, button: 0, isPrimary: true };
    fireEvent.pointerDown(launcher, { ...pointer, clientX: 70, clientY: 70 });
    fireEvent.pointerMove(launcher, { ...pointer, clientX: -2000, clientY: -2000 });
    fireEvent.pointerUp(launcher, pointer);
    fireEvent.click(launcher, { detail: 1 });
    expect(voice.start).not.toHaveBeenCalled();
    expect(launcher.parentElement).toHaveStyle({ left: "8px", top: "8px" });
    fireEvent.keyDown(launcher, { key: "ArrowRight" });
    expect(launcher.parentElement).toHaveStyle({ left: "24px" });
    unmount();
    render(<BundleenAiWidget />);
    expect(screen.getByRole("button", { name: "Talk to Bundleen AI" }).parentElement).toHaveStyle({ left: "24px", top: "8px" });
  });

  it("opens the panel on click, loads history, and closes on Escape returning focus to the launcher", async () => {
    render(<BundleenAiWidget />);
    const launcher = screen.getByRole("button", { name: "Talk to Bundleen AI" });

    fireEvent.click(screen.getByRole("button", { name: "Text" }));

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toBeInTheDocument();
    await waitFor(() => expect(fetch).toHaveBeenCalled());

    fireEvent.keyDown(document, { key: "Escape" });

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(document.activeElement).toBe(launcher);
  });

  it("closes via the in-panel close control", async () => {
    render(<BundleenAiWidget />);
    fireEvent.click(screen.getByRole("button", { name: "Text" }));
    await screen.findByRole("dialog");

    const closeButton = await screen.findByRole("button", { name: "Close Bundleen AI chat" });
    fireEvent.click(closeButton);

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it.each([true, false])("shows the requested section, preserves the text reply, and uncovers the mobile sheet (mobile=%s)", async mobile => {
    installMatchMediaStub(mobile);
    history.replaceState(null, "", "/app/hoa/dashboard?community=oak&status=open");
    const scroll = vi.fn();
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).includes("/history")) return Response.json({ messages: [] });
      return new Response([
        { type: "action", action: { view: "hoa-requests", communityId: "oak", status: "open" } },
        { type: "delta", text: "There are two open requests." },
        { type: "done", sources: [], conversationId: "current" },
      ].map(event => JSON.stringify(event)).join("\n"));
    }));
    render(<><section id="ai-hoa-requests-oak-open" ref={node => { if (node) node.scrollIntoView = scroll; }} /><BundleenAiWidget /></>);
    fireEvent.click(screen.getByRole("button", { name: "Text" }));
    const input = await screen.findByPlaceholderText("Ask Bundleen AI anything…");
    fireEvent.change(input, { target: { value: "Show open requests." } });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    await waitFor(() => expect(scroll).toHaveBeenCalledOnce());
    if (mobile) {
      expect(screen.queryByRole("dialog")).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Text" }));
    }
    expect(await screen.findByText("There are two open requests.")).toBeVisible();
  });

  it("presents a non-modal popover on desktop and a modal sheet on mobile", async () => {
    const mediaStub = installMatchMediaStub(false);
    const { unmount } = render(<BundleenAiWidget />);
    fireEvent.click(screen.getByRole("button", { name: "Text" }));
    let dialog = await screen.findByRole("dialog");
    expect(dialog).not.toHaveAttribute("aria-modal", "true");
    unmount();

    mediaStub.setMatches(true);
    render(<BundleenAiWidget />);
    fireEvent.click(screen.getByRole("button", { name: "Text" }));
    dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveAttribute("aria-modal", "true");
  });
});
