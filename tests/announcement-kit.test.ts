import { describe, expect, it } from "vitest";

import {
  ANNOUNCEMENT_POST_MAX_LENGTH,
  ANNOUNCEMENT_SUPPORT_EMAIL,
  announcementKitText,
  buildAnnouncementKit,
} from "@/lib/announcement-kit";
import { BOARD_PACKET_DRAFT_MARKER } from "@/content/marketing/board-packet";
import { SERVICE_TEMPLATES } from "@/lib/service-templates/catalog";
import { MIN_GROUP_HOMES, NEIGHBOR_TIERS } from "@/lib/service-templates/schema";

const URL = `https://bundleen.com/c/${"C".repeat(32)}`;
const input = { communityName: "Oak Ridge Estates", serviceKey: "pool_care", signUpUrl: URL };

// Same wording rules as the homepage (tests/homepage.test.tsx): no invented
// percentages, prices or ratings, and none of these promises.
const BANNED_PHRASES = ["guaranteed volume", "zero marketing", "48-hour opt-out", "without lifting a finger", "do almost nothing", "pre-qualified", "auto-enrolled", "background-checked", "vetted providers", "guaranteed savings", "prepaid jobs", "book now", "join for free"];
const NUMERIC_PROOF = /\d+\s?%|\$\d|\d(?:\.\d)?\s?[★⭐]/;

describe("buildAnnouncementKit", () => {
  const kit = buildAnnouncementKit(input);
  const parts = {
    email: `${kit.email.subject}\n${kit.email.body}`,
    flyer: announcementKitText(kit).flyer,
    post: kit.post,
  };

  it.each(Object.entries(parts))("the %s names the service, community, group pricing, 3-home start and link", (_name, text) => {
    expect(text).toContain("Oak Ridge Estates");
    expect(text.toLowerCase()).toContain("pool care");
    expect(text).toContain(`starts at ${MIN_GROUP_HOMES} homes`);
    expect(text).toMatch(/next size band/);
    expect(text).toContain(URL);
    expect(text).toContain("optional resident program, not an HOA vendor contract");
  });

  it.each(Object.entries(parts))("the %s fills every placeholder and follows the homepage wording rules", (_name, text) => {
    expect(text).not.toMatch(/[[\]]/);
    expect(text).not.toMatch(NUMERIC_PROOF);
    for (const phrase of BANNED_PHRASES) expect(text.toLowerCase()).not.toContain(phrase);
    // The draft marker belongs on the manager's preview, never in resident text.
    expect(text).not.toContain(BOARD_PACKET_DRAFT_MARKER);
    expect(text.toLowerCase()).not.toContain("legal review");
  });

  it("explains every neighbor tier band without prices", () => {
    expect(kit.groupSizes).toEqual(NEIGHBOR_TIERS.map((tier) => tier.maxHomes === null ? `${tier.minHomes}+ homes` : `${tier.minHomes}–${tier.maxHomes} homes`));
    for (const band of kit.groupSizes) {
      expect(kit.email.body).toContain(band);
      expect(parts.flyer).toContain(band);
    }
  });

  it("labels anything not live yet as planned and points questions to Bundleen support", () => {
    expect(kit.email.body).toMatch(/after completed visits is planned/);
    expect(parts.flyer).toMatch(/after completed visits is planned/);
    expect(kit.email.body).toContain(ANNOUNCEMENT_SUPPORT_EMAIL);
    expect(parts.flyer).toContain(ANNOUNCEMENT_SUPPORT_EMAIL);
    expect(ANNOUNCEMENT_SUPPORT_EMAIL).toBe("support@bundleen.com");
  });

  it("uses the template's own scope and schedule", () => {
    const template = SERVICE_TEMPLATES.find((entry) => entry.serviceKey === "pool_care")!;
    expect(kit.serviceName).toBe(template.displayName);
    expect(kit.flyer.included).toEqual(template.scope);
    expect(kit.flyer.schedule).toBe("Weekly, year-round");
  });

  it.each(Object.entries(parts))("the %s never claims enrollment is open or promises unsupported terms", (_name, text) => {
    // A shared community page can exist while this service is still gathering
    // homes, closed or full (review of #124), and HOA invitations use resident emails.
    expect(text).not.toMatch(/can now|is open to|now open|contact details|shared before you commit/i);
  });

  it("explains that residents see the details and maximum price before joining", () => {
    expect(kit.flyer.planned).toBe("Paying monthly after completed visits is planned. You review the details and maximum price before you join.");
  });

  it("labels a resident-chosen cadence (#155)", () => {
    const pool = SERVICE_TEMPLATES.find((entry) => entry.serviceKey === "pool_care")!;
    const residentChoice = { ...pool, frequency: { ...pool.frequency, cadence: "resident_choice" } } as unknown as typeof pool;
    const withTemplate = buildAnnouncementKit({ ...input, template: residentChoice });
    expect(withTemplate.flyer.schedule).toBe("You choose how often, year-round");
    expect(withTemplate.email.body).not.toContain("undefined");
  });

  it("falls back to a neutral schedule for a cadence it does not know", () => {
    const pool = SERVICE_TEMPLATES.find((entry) => entry.serviceKey === "pool_care")!;
    const unknown = { ...pool, frequency: { ...pool.frequency, cadence: "twice_a_year" } } as unknown as typeof pool;
    expect(buildAnnouncementKit({ ...input, template: unknown }).flyer.schedule).toBe("Schedule set with your provider, year-round");
  });

  it("keeps the neighborhood post short", () => {
    expect(kit.post.length).toBeLessThanOrEqual(ANNOUNCEMENT_POST_MAX_LENGTH);
    const long = buildAnnouncementKit({ ...input, communityName: "A".repeat(120) });
    expect(long.post.length).toBeLessThanOrEqual(ANNOUNCEMENT_POST_MAX_LENGTH);
  });

  it("builds a kit for every service template", () => {
    for (const template of SERVICE_TEMPLATES) {
      const built = buildAnnouncementKit({ ...input, serviceKey: template.serviceKey });
      expect(built.serviceKey).toBe(template.serviceKey);
      expect(JSON.stringify(built)).not.toMatch(NUMERIC_PROOF);
    }
  });

  it("rejects unknown services, empty or overlong names and non-https links", () => {
    expect(() => buildAnnouncementKit({ ...input, serviceKey: "lawn_mowing_xyz" })).toThrow(/Unknown service/);
    expect(() => buildAnnouncementKit({ ...input, communityName: "   " })).toThrow();
    expect(() => buildAnnouncementKit({ ...input, communityName: "A".repeat(121) })).toThrow();
    expect(() => buildAnnouncementKit({ ...input, signUpUrl: "http://bundleen.com/c/x" })).toThrow();
    expect(() => buildAnnouncementKit({ ...input, signUpUrl: "not a url" })).toThrow();
  });

  it("never leaves brackets from a community name in resident text", () => {
    const built = buildAnnouncementKit({ ...input, communityName: "  Oak   Ridge [Phase 2] " });
    expect(built.communityName).toBe("Oak Ridge (Phase 2)");
    expect(Object.values(announcementKitText(built)).join("\n")).not.toMatch(/[[\]]/);
  });
});
