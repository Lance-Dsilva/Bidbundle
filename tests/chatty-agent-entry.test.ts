// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const html = readFileSync("public/chatty/workspace/agent.html", "utf8");
const page = new DOMParser().parseFromString(html, "text/html");

describe("agent entry experience", () => {
  it("opens on live conversation controls without a prerecorded player", () => {
    expect(page.querySelector('form input, form textarea')).toBeTruthy();
    expect(page.body.textContent).toMatch(/mic/i);
    const buttons = Array.from(page.querySelectorAll("button"), button => button.textContent?.trim());
    expect(buttons).not.toContain("Speak");
    expect(buttons).not.toContain("Finish question");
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

it("greets the visitor and gives the studio a single accessible exit", () => {
  expect(page.getElementById("spoken")?.textContent).toBe(
    "Hi, I’m your Bundleen guide. What would you like to explore?",
  );
  const headerActions = page.querySelectorAll("header a, header button");
  expect(headerActions).toHaveLength(1);
  expect(headerActions[0].textContent?.trim()).toBe("×");
  expect(headerActions[0].getAttribute("aria-label")).toMatch(/close agent mode/i);
  const welcome = readFileSync("public/chatty/workspace/welcome.wav");
  expect(welcome.subarray(0, 4).toString()).toBe("RIFF");
  expect(welcome.subarray(8, 12).toString()).toBe("WAVE");
});
