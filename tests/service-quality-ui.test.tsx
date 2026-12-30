// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ServiceQualityReport } from "@/components/hoa/ServiceQualityReport";
import { QualityResolutionForm } from "@/components/hoa/QualityResolutionForm";
const problem = { report: null, reportUntil: "Sat, Jan 2, 9:00 AM", notChargedIfUnfixed: true, complaints: ["Dirty pool", "Cloudy water"], notCounted: ["Leaves that fell in after the visit"] };
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it("preserves the report text when the server rejects an expired window", async () => {
  const fetch = vi.fn().mockResolvedValue({ ok: false, json: async () => ({ error: "Report within 72 hours." }) }); vi.stubGlobal("fetch", fetch);
  render(<ServiceQualityReport visitId="visit-1" problem={problem} />);
  fireEvent.click(screen.getByRole("button", { name: "Report a problem" }));
  fireEvent.change(screen.getByLabelText("What went wrong?"), { target: { value: "The cleaning was incomplete." } });
  // jsdom cannot attach a file to a required input, so submit the form itself.
  fireEvent.submit(screen.getByRole("button", { name: "Submit report" }).closest("form")!);
  await screen.findByRole("alert");
  expect((screen.getByLabelText("What went wrong?") as HTMLTextAreaElement).value).toBe("The cleaning was incomplete.");
  expect(screen.queryByText(/Your report is saved/)).toBeNull();
});

it("submits only the resident's report fields and shows the support follow-up", async () => {
  const fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ id: "claim", photos: [] }) }); vi.stubGlobal("fetch", fetch);
  render(<ServiceQualityReport visitId="visit-1" problem={problem} />);
  fireEvent.click(screen.getByRole("button", { name: "Report a problem" }));
  fireEvent.change(screen.getByLabelText("What went wrong?"), { target: { value: "The cleaning was incomplete." } });
  // jsdom cannot attach a file to a required input, so submit the form itself.
  fireEvent.submit(screen.getByRole("button", { name: "Submit report" }).closest("form")!);
  await screen.findByRole("status");
  const sent = fetch.mock.calls[0][1].body as FormData;
  expect([...sent.keys()].sort()).toEqual(["complaint", "description", "file"]);
  expect(sent.get("complaint")).toBe("Dirty pool"); expect(sent.get("file")).toBeInstanceOf(File);
  expect(screen.getByRole("link", { name: "Support" }).getAttribute("href")).toBe("/app/support");
});

it("does not describe a pending resolution request as an executed refund", async () => {
  const fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ resolution: "refund_pending", executed: false }) }); vi.stubGlobal("fetch", fetch);
  render(<QualityResolutionForm claimId="claim" />);
  fireEvent.change(screen.getByLabelText("Requested resolution"), { target: { value: "request_refund" } });
  fireEvent.change(screen.getByLabelText("Internal reason"), { target: { value: "The agreed service was not completed." } });
  fireEvent.click(screen.getByRole("button", { name: "Record pending resolution" }));
  await waitFor(() => expect(screen.getByRole("status").textContent).toContain("No refund or redo has been executed"));
});

it("needs a photo and lists what the service does not cover", () => {
  render(<ServiceQualityReport visitId="visit-1" problem={problem} />);
  fireEvent.click(screen.getByRole("button", { name: "Report a problem" }));
  expect((screen.getByLabelText("Photo of the problem") as HTMLInputElement).required).toBe(true);
  expect(screen.getByText("Leaves that fell in after the visit")).toBeTruthy();
  expect(screen.getByText(/until Sat, Jan 2, 9:00 AM/)).toBeTruthy();
});

it("shows a made report instead of the button, and says when the visit is free", () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ photos: [] }) }));
  const report = { id: "claim", complaint: "Dirty pool", state: "reported", open: true, fixBy: "Sat, Jan 2, 9:00 AM", fixDay: null };
  const { rerender } = render(<ServiceQualityReport visitId="visit-1" problem={{ ...problem, report }} />);
  expect(screen.queryByRole("button", { name: "Report a problem" })).toBeNull();
  expect(screen.getByText(/fix it by Sat, Jan 2, 9:00 AM. If they do not, you are not charged/)).toBeTruthy();
  rerender(<ServiceQualityReport visitId="visit-1" problem={{ ...problem, report: { ...report, state: "not_charged", open: false } }} />);
  expect(screen.getByText(/not fixed, so you are not charged/)).toBeTruthy();
});
