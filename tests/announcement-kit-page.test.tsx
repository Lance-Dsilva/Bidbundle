// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AnnouncementKit } from "@/components/hoa/AnnouncementKit";
import { BOARD_PACKET_DRAFT_MARKER } from "@/content/marketing/board-packet";
import { buildAnnouncementKit, type AnnouncementKitResult } from "@/lib/announcement-kit";

const url = `https://bundleen.com/c/${"C".repeat(32)}`;
const ready: AnnouncementKitResult = {
  status: "ready",
  communityName: "Oak Ridge Estates",
  serviceKey: "pool_care",
  serviceName: "Weekly pool care",
  signUpUrl: url,
  qrSvg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M0 0h1v1H0z"/></svg>',
  kit: buildAnnouncementKit({ communityName: "Oak Ridge Estates", serviceKey: "pool_care", signUpUrl: url }),
};

afterEach(cleanup);

describe("AnnouncementKit", () => {
  it("shows the email, flyer and post sections, each with a heading and a copy button", () => {
    render(<AnnouncementKit result={ready} />);
    for (const name of ["Email or newsletter", "Printable flyer", "Neighborhood post"]) {
      const section = screen.getByRole("region", { name });
      expect(within(section).getByRole("button", { name: /^Copy/ })).toBeInTheDocument();
    }
    const email = screen.getByRole("region", { name: "Email or newsletter" });
    expect(email).toHaveTextContent(ready.kit.email.subject);
    expect(screen.getByRole("region", { name: "Neighborhood post" })).toHaveTextContent(ready.kit.post);
  });

  it("labels the QR code and prints the plain URL beside it", () => {
    render(<AnnouncementKit result={ready} />);
    const flyer = screen.getByRole("region", { name: "Printable flyer" });
    const qr = within(flyer).getByRole("img", { name: /QR code.*Oak Ridge Estates/ });
    expect(qr.getAttribute("src")).toMatch(/^data:image\/svg\+xml;charset=utf-8,%3Csvg/);
    expect(flyer).toHaveTextContent(url);
  });

  it("has a letter-size print layout for the flyer and a print button", () => {
    const { container } = render(<AnnouncementKit result={ready} />);
    expect(container.querySelector("#announcement-flyer")).not.toBeNull();
    const style = container.querySelector("style")!.textContent!;
    expect(style).toMatch(/@media print/);
    expect(style).toMatch(/size:\s*letter/);
    const print = vi.fn();
    vi.stubGlobal("print", print);
    fireEvent.click(screen.getByRole("button", { name: "Print flyer" }));
    expect(print).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("copies the exact resident text", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    render(<AnnouncementKit result={ready} />);
    fireEvent.click(within(screen.getByRole("region", { name: "Neighborhood post" })).getByRole("button", { name: /^Copy/ }));
    expect(writeText).toHaveBeenCalledWith(ready.kit.post);
    expect(await screen.findByText("Copied")).toBeInTheDocument();
  });

  it("marks the preview as pending legal review outside the resident text", () => {
    render(<AnnouncementKit result={ready} />);
    expect(screen.getByRole("note")).toHaveTextContent(BOARD_PACKET_DRAFT_MARKER);
    for (const name of ["Email or newsletter", "Printable flyer", "Neighborhood post"]) {
      expect(screen.getByRole("region", { name })).not.toHaveTextContent(/legal review/i);
    }
  });

  it.each(["sharing_off", "no_share"] as const)("renders a not-ready state with no QR or link when %s", (reason) => {
    const { container } = render(<AnnouncementKit result={{ status: "not_ready", reason, communityName: "Oak Ridge Estates", serviceKey: "pool_care", serviceName: "Weekly pool care" }} />);
    expect(screen.getByRole("status")).toHaveTextContent(/not ready/i);
    expect(screen.queryByRole("img")).toBeNull();
    expect(container.textContent).not.toMatch(/https?:\/\//);
    expect(screen.queryByRole("region", { name: "Printable flyer" })).toBeNull();
    if (reason === "no_share") expect(screen.getByRole("status")).toHaveTextContent(/share a service request/i);
  });
});

  it("explains a missing selected-service share without presenting sendable content", () => {
    render(<AnnouncementKit result={{ status: "not_ready", reason: "no_service_share", communityName: "Oak Ridge", serviceKey: "pool_care", serviceName: "Weekly pool care" }} />);
    expect(screen.getByRole("status")).toHaveTextContent("is not currently sharing Weekly pool care");
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Copy/ })).not.toBeInTheDocument();
  });
