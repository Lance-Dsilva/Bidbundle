// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const source = (path: string) =>
  readFileSync(resolve(import.meta.dirname, "../public/bundleen-home", path), "utf8");

const samples: Record<string, string> = {
  name: "Example Resident", email: "resident@example.org", city: "Irvine",
  zip: "92614", hoa: "Sample HOA", street: "100 Sample St", message: "Sample question",
  business: "Example Company", area: "Irvine", credentials: "ready",
};

describe.each(["index.html", "overview.html"])("%s demo forms", page => {
  let panel: HTMLDialogElement;
  const fetchSpy = vi.fn();
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", fetchSpy);
    history.replaceState(null, "", page === "index.html" ? "/" : "/overview.html");
    document.body.innerHTML = source(page).split(/<body[^>]*>/)[1].split("</body>")[0];
    panel = document.querySelector<HTMLDialogElement>("#panel")!;
    panel.showModal = () => { panel.open = true; };
    panel.close = () => { panel.open = false; };
    // The standalone module is loaded without the unrelated 3D renderer.
    const events = vi.spyOn(window, "addEventListener");
    window.eval("(() => {" + source("assets/requests.js") + "})()");
    for (const [event, listener] of events.mock.calls) {
      if (event === "hashchange") window.removeEventListener(event, listener);
    }
    events.mockRestore();
  });

  afterEach(() => {
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  function open(type: string) {
    const link = document.querySelector<HTMLAnchorElement>(`a[href="#${type}"]`)!;
    link.click();
    expect(panel.open).toBe(true);
    const form = panel.querySelector("form")!;
    for (const [name, value] of Object.entries(samples)) {
      const field = form.elements.namedItem(name) as HTMLInputElement | null;
      if (field) field.value = value;
    }
    return { form, link };
  }

  it.each(["board", "address", "provider", "contact"])("completes %s locally and closes", type => {
    const { form, link } = open(type);
    expect(panel.querySelector(".eyebrow")).toHaveTextContent(/demo/i);
    expect(panel).not.toHaveTextContent(/sent or saved/i);
    expect(form.checkValidity()).toBe(true);
    form.requestSubmit();
    expect(panel.querySelector("#title")).toHaveTextContent(/^Done$/);
    expect(panel.querySelector(".eyebrow")).not.toBeVisible();
    expect(panel.querySelector("#inside")).toBeEmptyDOMElement();
    expect(panel.querySelector("form")).toBeNull();
    vi.advanceTimersByTime(1000);
    expect(panel.open).toBe(true);
    vi.advanceTimersByTime(1500);
    expect(panel.open).toBe(false);
    expect(document.activeElement).toBe(link);
    expect(location.hash).not.toBe("#" + type);
    link.click();
    expect(panel.querySelector(".eyebrow")).toBeVisible();
    expect(panel.querySelector("input[name=email]")).toHaveValue("");
  });

  it("keeps invalid entries open for correction", () => {
    const { form } = open("address");
    const zip = form.querySelector<HTMLInputElement>("input[name=zip]")!;
    zip.value = "10001";
    form.requestSubmit();
    expect(panel).toHaveTextContent("California ZIP code");
    zip.value = "92614";
    form.querySelector<HTMLInputElement>("input[name=street]")!.value = "  ";
    form.requestSubmit();
    expect(panel).toHaveTextContent("Complete each field");
    vi.advanceTimersByTime(3000);
    expect(panel.open).toBe(true);
  });

  it("never closes a later form when the previous confirmation was dismissed", () => {
    open("contact").form.requestSubmit();
    panel.querySelector<HTMLButtonElement>(".close")!.click();
    open("provider");
    vi.advanceTimersByTime(3000);
    expect(panel.open).toBe(true);
    expect(panel.querySelector("form")).not.toBeNull();
  });
});
