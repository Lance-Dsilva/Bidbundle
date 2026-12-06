// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const html = readFileSync("public/chatty/workspace/agent.html", "utf8");
const page = new DOMParser().parseFromString(html, "text/html");

describe("agent entry experience", () => {
  it("opens on live conversation controls without a prerecorded player", () => {
    expect(page.querySelector('form input, form textarea')).toBeTruthy();
    expect(page.body.textContent).toMatch(/speak|microphone/i);
    expect(page.querySelector('video, audio[src], [data-chapter], #seek')).toBeNull();
    expect(html).not.toMatch(/conversation\.m4a|conversation-data\.js|Play conversation/i);
  });
});

it("registers the opening cue before the chat entry link becomes interactive", () => {
  const chat = new DOMParser().parseFromString(
    readFileSync("public/chatty/workspace/index.html", "utf8"),
    "text/html",
  );
  const entry = chat.head.querySelector('script[src$="/agent-entry.js"]');
  expect(entry).toBeTruthy();
  expect(entry?.matches("[defer], [async], [type=module]")).toBe(false);
  expect(chat.querySelector("#agent-link")?.getAttribute("href")).toBe("/chatty/agent");
});
