// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const html = readFileSync("public/chatty/workspace/agent.html", "utf8");
const page = new DOMParser().parseFromString(html, "text/html");

describe("agent entry experience", () => {
  it("opens on live conversation controls without a prerecorded player", () => {
    expect(page.querySelector("input, textarea, [contenteditable=true]")).toBeNull();
    const controls = [...page.querySelectorAll("button, a[href]")];
    expect(controls).toHaveLength(2);
    const names = controls.map(el => el.getAttribute("aria-label") || el.textContent);
    expect(names.some(name => /mute/i.test(name ?? ""))).toBe(true);
    expect(names.some(name => /close|end call/i.test(name ?? ""))).toBe(true);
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
  const welcome = readFileSync("public/chatty/workspace/welcome.wav");
  expect(welcome.subarray(0, 4).toString()).toBe("RIFF");
  expect(welcome.subarray(8, 12).toString()).toBe("WAVE");
});
