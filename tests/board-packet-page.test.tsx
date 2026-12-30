// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

import BoardPacketPage, { metadata } from "@/app/hoa/board-packet/page";
import CommunityOnboardingPage from "@/app/community-onboarding/page";
import { BOARD_PACKET_PDF_PATH, boardPacketSections } from "@/content/marketing/board-packet";

afterEach(cleanup);

describe("/hoa/board-packet board packet page", () => {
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

  it("carries the final agreement terms, not a draft (#146)", () => {
    render(<BoardPacketPage />);
    expect(document.body.textContent).not.toMatch(/draft|pending|to be confirmed|counsel|reserve/i);
    expect(document.body.textContent).toContain("The signed Bundleen Community Service Agreement controls.");
    const agreement = document.getElementById("service-agreement")!;
    for (const phrase of [/90 days/, /15 days’ written notice/, /association pays nothing/i, /no share of revenue/i, /provider sells the service/i,
      /does not choose a provider/i, /payment agent/i, /negligence, willful misconduct or breach/i, /additional insured/i]) expect(agreement).toHaveTextContent(phrase);
  });

  it("states what the HOA does and does not do, and keeps samples clearly marked", () => {
    render(<BoardPacketPage />);
    const overview = document.getElementById("overview")!;
    for (const phrase of [/approve the agreement, with its initial 90-day term/i, /approve the announcement/i, /choose or hire a provider/i, /roster/i, /billing/i, /complaints/i]) expect(overview).toHaveTextContent(phrase);
    expect(document.getElementById("resident-announcement")).toHaveTextContent(/optional/i);
    expect(document.getElementById("insurance-certificate")).toHaveTextContent(/SAMPLE/);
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
    expect(BOARD_PACKET_PDF_PATH).toBe("/hoa/board-packet/board-packet.pdf");
  });
});

describe("community onboarding page", () => {
  it("links boards to the board packet", () => {
    render(<CommunityOnboardingPage />);
    expect(screen.getByRole("link", { name: /board packet/i })).toHaveAttribute("href", "/hoa/board-packet");
  });
});
