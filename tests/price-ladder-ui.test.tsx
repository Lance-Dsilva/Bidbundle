// @vitest-environment jsdom
import React from "react";
import { renderToString } from "react-dom/server";
import { render, screen, cleanup, act } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { PriceLadder } from "../src/components/ui/PriceLadder";
afterEach(() => { cleanup(); vi.useRealTimers(); });
const tiers = [{ minHomes: 1, perHomeCents: 12000 }, { minHomes: 10, perHomeCents: 10000 }];
it("shows the current tier and exact remaining homes with full-term units", () => {
  render(<PriceLadder tiers={tiers} joinedHomes={9} />);
  expect(screen.getByText("9 homes joined")).toBeTruthy();
  expect(screen.getByRole("status").textContent).toBe("1 more home to unlock $100.00");
  expect(screen.getAllByRole("listitem")[0].getAttribute("aria-current")).toBe("step");
  expect(screen.getAllByRole("listitem")[0].textContent).toContain("full service term");
});
it("highlights the newly unlocked price and states the cap", () => {
  render(<PriceLadder tiers={tiers} joinedHomes={10} />);
  expect(screen.getByRole("status").textContent).toBe("Lowest group price unlocked");
  expect(screen.getAllByRole("listitem")[1].getAttribute("aria-current")).toBe("step");
  expect(screen.getByText(/never exceed/)).toBeTruthy();
});

it("does not advertise an already protected discount as still locked after withdrawals",()=>{render(<PriceLadder tiers={tiers} joinedHomes={2} guaranteedPerHomeCents={10000}/>);expect(screen.getByRole("status").textContent).toBe("Lowest group price unlocked");expect(screen.getAllByRole("listitem")[1].getAttribute("aria-current")).toBe("step");});

it.each(["open_for_bids", "bidding_closed", "awarded", "scheduled", "in_progress", "completed", "cancelled", "failed"])("retains historical tiers without future enrollment promises for %s", (status) => {
  render(<PriceLadder tiers={tiers} joinedHomes={2} guaranteedPerHomeCents={10000} enrollment={{ status, participantsLockedAt: null, enrollmentClosesAt: null }} />);
  expect(screen.getAllByRole("listitem")).toHaveLength(2);
  expect(screen.getByText(/Recorded protected group price:/).textContent).toContain("$100.00");
  expect(screen.getAllByRole("listitem")[1].textContent).toContain("recorded group price");
  expect(screen.queryByRole("status")).toBeNull();
  expect(screen.queryByText(/to unlock|Lowest group price unlocked|Your final price is set/)).toBeNull();
  expect(screen.getByText(/Enrollment is closed/)).toBeTruthy();
});
it.each([
  { participantsLockedAt: "2026-01-01T00:00:00Z", enrollmentClosesAt: null },
  { participantsLockedAt: null, enrollmentClosesAt: "2020-01-01T00:00:00Z" },
  { participantsLockedAt: null, enrollmentClosesAt: new Date().toISOString() },
  { participantsLockedAt: null, enrollmentClosesAt: "invalid" },
])("treats collecting requests with closed or invalid enrollment context as history: %j", (context) => {
  render(<PriceLadder tiers={tiers} joinedHomes={9} enrollment={{status: "collecting_interest", ...context}} />);
  expect(screen.queryByRole("status")).toBeNull();
  expect(screen.getByText(/Enrollment is closed/)).toBeTruthy();
});
it("keeps exact live progress with an unlocked future deadline", () => {
  render(<PriceLadder tiers={tiers} joinedHomes={9} enrollment={{ status: "collecting_interest", participantsLockedAt: null, enrollmentClosesAt: "2099-01-01T00:00:00Z" }} />);
  expect(screen.getByRole("status").textContent).toBe("1 more home to unlock $100.00");
  expect(screen.getByText(/Your final price is set/)).toBeTruthy();
});

it("closes an idle ladder at the exact deadline and reschedules a changed deadline", () => {
  vi.useFakeTimers();
  const now = new Date("2026-11-28T12:00:00Z");
  vi.setSystemTime(now);
  const context = { status: "collecting_interest", participantsLockedAt: null, enrollmentClosesAt: new Date(+now + 1000).toISOString() };
  const view = render(<PriceLadder tiers={tiers} joinedHomes={9} enrollment={context} />);
  expect(screen.getByRole("status")).toHaveTextContent("1 more home");
  act(() => vi.advanceTimersByTime(999));
  expect(screen.getByRole("status")).toBeTruthy();
  view.rerender(<PriceLadder tiers={tiers} joinedHomes={9} enrollment={{...context, enrollmentClosesAt: new Date(+now + 2000).toISOString()}} />);
  act(() => vi.advanceTimersByTime(1));
  expect(screen.getByRole("status")).toBeTruthy();
  act(() => vi.advanceTimersByTime(1000));
  expect(screen.queryByRole("status")).toBeNull();
  expect(screen.getByText(/Enrollment is closed/)).toBeTruthy();
  view.unmount();
  expect(vi.getTimerCount()).toBe(0);
});
it("chunks deadlines beyond the browser timer limit without prematurely closing", () => {
  vi.useFakeTimers(); vi.setSystemTime(new Date("2026-11-28T12:00:00Z"));
  const view = render(<PriceLadder tiers={tiers} joinedHomes={9} enrollment={{status:"collecting_interest",participantsLockedAt:null,enrollmentClosesAt:new Date(Date.now()+2_147_483_648).toISOString()}} />);
  act(() => vi.advanceTimersByTime(2_147_483_647));
  expect(screen.getByRole("status")).toBeTruthy();
  act(() => vi.advanceTimersByTime(1));
  expect(screen.queryByRole("status")).toBeNull();
  view.unmount(); expect(vi.getTimerCount()).toBe(0);
});

it("renders a neutral dated SSR snapshot without promising enrollment or claiming it closed", () => {
 const html = renderToString(<PriceLadder tiers={tiers} joinedHomes={9} enrollment={{status:"collecting_interest",participantsLockedAt:null,enrollmentClosesAt:"2099-01-01T00:00:00Z"}} />);
 expect(html).toContain("Checking enrollment availability");
 expect(html).not.toMatch(/Enrollment is closed|to unlock|Your final price is set/);
 expect(html).toContain("$120.00");
});

it("says the prices are the provider's and that Bundleen's fee is shown before joining", () => {
  render(<PriceLadder tiers={tiers} joinedHomes={9} />);
  expect(screen.getByText("Prices shown are the provider’s. Bundleen’s fee is added to each charge and included in the maximum shown before joining.")).toBeTruthy();
});
