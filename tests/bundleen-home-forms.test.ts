// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { visitorServiceInterestSchema } from "@/lib/service-interest";
import { websiteInquirySchema } from "@/lib/validation/website-inquiry";

const source = (path: string) =>
  readFileSync(resolve(import.meta.dirname, "../public/bundleen-home", path), "utf8");

const samples: Record<string, string> = {
  name: "Example Resident", email: "resident@example.org", city: "Irvine",
  zip: "92614", hoa: "Sample HOA", street: "100 Sample St", message: "Sample question",
  business: "Example Company", area: "Irvine", credentials: "ready",
};

describe.each(["index.html", "overview.html"])("%s forms", page => {
  let panel: HTMLDialogElement;
  const fetchSpy = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();
  const answer = (status: number) => new Response("{}", { status });
  beforeEach(() => {
    vi.useFakeTimers();
    fetchSpy.mockReset().mockImplementation(async () => answer(201));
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

  /** Lets the pending request settle without moving the auto-close timer. */
  const settle = () => vi.advanceTimersByTimeAsync(0);
  const title = () => panel.querySelector("#title");

  it.each([
    ["board", { name: "Example Resident", hoa: "Sample HOA", city: "Irvine", zip: "92614", email: "resident@example.org" }],
    ["address", { street: "100 Sample St", city: "Irvine", zip: "92614", hoa: "Sample HOA", service: "pool", email: "resident@example.org" }],
    ["provider", { business: "Example Company", name: "Example Resident", email: "resident@example.org", area: "Irvine", service: "pool", credentials: "ready" }],
    ["contact", { email: "resident@example.org", message: "Sample question" }],
  ])("sends %s to Bundleen, confirms and closes", async (type, fields) => {
    const { form, link } = open(type);
    expect(panel).not.toHaveTextContent(/demo/i);
    expect(form.checkValidity()).toBe(true);
    form.requestSubmit();
    expect(title()).not.toHaveTextContent("Done");
    await settle();
    expect(fetchSpy).toHaveBeenCalledOnce();
    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe("/api/website-inquiries");
    expect(init.method).toBe("POST");
    const sent = JSON.parse(String(init.body));
    expect(sent).toEqual({ kind: type, ...fields });
    // The exact body the page sends must be one the server accepts.
    expect(websiteInquirySchema.safeParse(sent).success).toBe(true);
    expect(title()).toHaveTextContent(/^Done$/);
    expect(panel.querySelector(".eyebrow")).not.toBeVisible();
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

  it.each([
    ["a server failure", async () => answer(503), "could not send"],
    ["a rate limit", async () => answer(429), "Too many requests"],
    ["a refused entry", async () => answer(400), "Check your entries"],
    ["a lost connection", async () => { throw new TypeError("offline"); }, "could not send"],
  ])("never says Done after %s and keeps the entries for a retry", async (_name, reply, message) => {
    fetchSpy.mockImplementationOnce(reply);
    const { form } = open("contact");
    form.requestSubmit();
    await settle();
    expect(title()).not.toHaveTextContent("Done");
    expect(panel.querySelector("[role=alert]")).toHaveTextContent(message);
    expect(form.querySelector("textarea")).toHaveValue("Sample question");
    form.requestSubmit();
    await settle();
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(title()).toHaveTextContent(/^Done$/);
  });

  it("sends once when submitted twice", async () => {
    const { form } = open("contact");
    form.dispatchEvent(new Event("submit", { cancelable: true }));
    form.dispatchEvent(new Event("submit", { cancelable: true }));
    await settle();
    expect(fetchSpy).toHaveBeenCalledOnce();
  });

  it("does not disturb another form opened while the first was sending", async () => {
    let finish!: (response: Response) => void;
    fetchSpy.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    open("contact").form.requestSubmit();
    panel.querySelector<HTMLButtonElement>(".close")!.click();
    open("provider");
    finish(answer(201));
    await vi.advanceTimersByTimeAsync(3000);
    expect(panel.open).toBe(true);
    expect(panel.querySelector("input[name=business]")).not.toBeNull();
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
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("never closes a later form when the previous confirmation was dismissed", async () => {
    open("contact").form.requestSubmit();
    await settle();
    panel.querySelector<HTMLButtonElement>(".close")!.click();
    open("provider");
    vi.advanceTimersByTime(3000);
    expect(panel.open).toBe(true);
    expect(panel.querySelector("form")).not.toBeNull();
  });

  it("lists the services with their current status and takes interest in a coming-soon one (#135)", async () => {
    const services = [
      { key: "pool_care", name: "Pool care", status: "live", statusLabel: "Live", cadence: "Weekly", summary: "Clean water." },
      { key: "pet_waste", name: "Pet <b>waste</b>", status: "coming_soon", statusLabel: "Coming soon" },
    ];
    fetchSpy.mockImplementationOnce(async () => Response.json({ services }));
    document.querySelector<HTMLAnchorElement>('a[href="#services"]')!.click();
    await settle();
    expect(fetchSpy.mock.calls[0][0]).toBe("/api/service-interest");
    const rows = [...panel.querySelectorAll("li")];
    expect(rows.map((row) => row.querySelector("span")!.textContent)).toEqual(["Live", "Coming soon"]);
    expect(rows[0]).toHaveTextContent("Weekly. Clean water.");
    expect(rows[0].querySelector("button")).toBeNull();
    expect(rows[1].querySelector("b")!.textContent).toBe("Pet <b>waste</b>");
    rows[1].querySelector("button")!.click();
    const form = panel.querySelector("form")!;
    for (const [name, value] of Object.entries({ addressLine1: "100 Sample St", postalCode: "10001", email: "resident@example.org" })) (form.elements.namedItem(name) as HTMLInputElement).value = value;
    form.requestSubmit();
    expect(panel).toHaveTextContent("California ZIP code");
    (form.elements.namedItem("postalCode") as HTMLInputElement).value = "92614";
    form.requestSubmit();
    await settle();
    expect(fetchSpy.mock.calls[1][0]).toBe("/api/service-interest");
    const sent = JSON.parse(String(fetchSpy.mock.calls[1][1].body));
    expect(sent).toEqual({ serviceKey: "pet_waste", addressLine1: "100 Sample St", postalCode: "92614", email: "resident@example.org" });
    expect(visitorServiceInterestSchema.safeParse(sent).success).toBe(true);
    expect(title()).toHaveTextContent(/^Done$/);
  });

  it("says so when the services cannot be loaded", async () => {
    fetchSpy.mockImplementationOnce(async () => answer(503));
    document.querySelector<HTMLAnchorElement>('a[href="#services"]')!.click();
    await settle();
    expect(panel).toHaveTextContent("could not load the services");
  });
});
