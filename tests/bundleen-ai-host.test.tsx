// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useState } from "react";

const identity = vi.hoisted(() => ({ isLoaded: true, userId: "member", sessionId: "session-1" }));
vi.mock("@clerk/nextjs", () => ({ useAuth: () => identity }));
vi.mock("@/components/ai/BundleenAiWidget", () => ({
  BundleenAiWidget: ({ subtitle }: { subtitle?: string }) => {
    const [turns, setTurns] = useState(0);
    return <button onClick={() => setTurns(count => count + 1)}>{subtitle} {turns}</button>;
  },
}));
import { BundleenAiHost, BundleenAiShell } from "@/components/ai/BundleenAiHost";

function SupportShell() { return <BundleenAiShell subtitle="Support" />; }
function HoaShell() { return <BundleenAiShell subtitle="HOA" />; }

beforeEach(() => Object.assign(identity, { isLoaded: true, userId: "member", sessionId: "session-1" }));
afterEach(cleanup);

it("preserves the conversation from a protected support shell into the HOA dashboard", () => {
  const view = render(<BundleenAiHost><SupportShell /></BundleenAiHost>);
  fireEvent.click(screen.getByRole("button", { name: "Support 0" }));
  view.rerender(<BundleenAiHost><HoaShell /></BundleenAiHost>);
  expect(screen.getByRole("button", { name: "HOA 1" })).toBeVisible();
});

it("does not mount before the authorized shell, on sign-out, or after leaving that shell", () => {
  const view = render(<BundleenAiHost><p>Authenticating</p></BundleenAiHost>);
  expect(screen.queryByRole("button")).toBeNull();
  identity.userId = "";
  view.rerender(<BundleenAiHost><SupportShell /></BundleenAiHost>);
  expect(screen.queryByRole("button")).toBeNull();
  identity.userId = "member";
  view.rerender(<BundleenAiHost><SupportShell /></BundleenAiHost>);
  expect(screen.getByRole("button")).toBeVisible();
  view.rerender(<BundleenAiHost><p>Access denied</p></BundleenAiHost>);
  expect(screen.queryByRole("button")).toBeNull();
});

it.each(["userId", "sessionId"] as const)("discards mounted interaction state when %s changes", key => {
  const view = render(<BundleenAiHost><SupportShell /></BundleenAiHost>);
  fireEvent.click(screen.getByRole("button", { name: "Support 0" }));
  identity[key] = "other";
  view.rerender(<BundleenAiHost><SupportShell /></BundleenAiHost>);
  expect(screen.getByRole("button", { name: "Support 0" })).toBeVisible();
});
