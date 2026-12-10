// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";

import BoardPacketPage, { metadata } from "@/app/hoa/pilot/page";
import CommunityOnboardingPage from "@/app/community-onboarding/page";
import { BOARD_PACKET_PDF_PATH, boardPacketSections } from "@/content/marketing/board-packet";

afterEach(cleanup);

describe("/hoa/pilot board packet page", () => {
  it("renders every packet section with a heading", () => {
    render(<BoardPacketPage />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/board packet/i);
    for (const section of boardPacketSections) {
      const heading = screen.getByRole("heading", { level: 2, name: section.title });
      expect(heading.closest("section")).toHaveAttribute("id", section.id);
    }
    expect(metadata.title).toBeTruthy();
    expect(metadata.description).toBeTruthy();
  });

  it("marks every legal section as a draft pending legal review", () => {
    render(<BoardPacketPage />);
    const legal = boardPacketSections.filter((section) => section.legalDraft);
    expect(legal.map((section) => section.id)).toEqual(expect.arrayContaining(["pilot-agreement", "resident-announcement", "insurance-certificate", "reserve-share"]));
    for (const section of legal) {
      expect(within(document.getElementById(section.id)!).getByText("Draft — pending legal review")).toBeInTheDocument();
    }
  });

  it("states what the HOA does and does not do, and keeps samples clearly marked", () => {
    render(<BoardPacketPage />);
    const overview = document.getElementById("overview")!;
    expect(overview).toHaveTextContent(/approve one announcement/i);
    for (const phrase of [/vendor contract/i, /roster/i, /billing/i, /complaints/i]) expect(overview).toHaveTextContent(phrase);
    const agreement = document.getElementById("pilot-agreement")!;
    for (const phrase of [/90 days/, /free to the HOA/i, /one email/i, /indemnif/i, /additional insured/i]) expect(agreement).toHaveTextContent(phrase);
    expect(document.getElementById("resident-announcement")).toHaveTextContent(/optional/i);
    expect(document.getElementById("insurance-certificate")).toHaveTextContent(/SAMPLE/);
    const reserve = document.getElementById("reserve-share")!;
    expect(reserve).toHaveTextContent(/planned/i);
    expect(reserve).toHaveTextContent(/managers and management companies receive nothing/i);
    // No invented rates, prices or counts anywhere on the page.
    expect(document.body.textContent).not.toMatch(/\d+\s?%|\$\d/);
  });

  it("does not promise residents that the HOA keeps their contact details private", () => {
    // HOA managers invite residents by email, so the sample announcement must
    // not tell residents the association "does not share your contact details".
    const announcement = boardPacketSections.find((section) => section.id === "resident-announcement")!;
    expect(JSON.stringify(announcement)).not.toMatch(/contact details/i);
  });

  it("is honest that managers may invite residents by email", () => {
    const overview = JSON.stringify(boardPacketSections.find((section) => section.id === "overview"));
    expect(overview).not.toMatch(/Share a resident roster/);
    expect(overview).toMatch(/full resident roster/);
    expect(overview).toMatch(/invite individual residents by email/);
  });

  it("links to the downloadable board packet PDF", () => {
    render(<BoardPacketPage />);
    const download = screen.getByRole("link", { name: /download board packet/i });
    expect(download).toHaveAttribute("href", BOARD_PACKET_PDF_PATH);
    expect(BOARD_PACKET_PDF_PATH).toBe("/hoa/pilot/board-packet.pdf");
  });
});

describe("community onboarding page", () => {
  it("links boards to the board packet", () => {
    render(<CommunityOnboardingPage />);
    expect(screen.getByRole("link", { name: /board packet/i })).toHaveAttribute("href", "/hoa/pilot");
  });
});
