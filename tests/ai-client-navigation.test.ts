// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { showAssistantTarget } from "@/components/ai/showAssistantTarget";
import styles from "@/components/ai/mascot.module.css";

const action = { view: "hoa-requests", communityId: "hoa1", status: "open" };
const href = "/app/hoa/dashboard?community=hoa1&status=open";
const router = { push: vi.fn(), replace: vi.fn() };
function section(id: string) {
  const node = document.createElement("section");
  node.id = id;
  node.scrollIntoView = vi.fn();
  document.body.append(node);
  return node;
}

afterEach(() => {
  document.body.replaceChildren();
  history.replaceState(null, "", "/");
  vi.clearAllMocks();
});

it("waits for the filtered community section to render before scrolling and highlighting it", async () => {
  const controller = new AbortController();
  const pending = showAssistantTarget(action, controller.signal, router);
  expect(router.push).toHaveBeenCalledWith(href, { scroll: false });
  history.replaceState(null, "", href);
  const other = section("ai-hoa-requests-hoa2-open");
  await Promise.resolve();
  expect(other.scrollIntoView).not.toHaveBeenCalled();
  const target = section("ai-hoa-requests-hoa1-open");
  await expect(pending).resolves.toBe(true);
  expect(target.scrollIntoView).toHaveBeenCalledOnce();
  expect(target.classList.contains(styles.highlight)).toBe(true);
  controller.abort();
  expect(target.classList.contains(styles.highlight)).toBe(false);
});

it("rejects unexpected actions and ignores an operation stopped before dispatch", async () => {
  const controller = new AbortController();
  expect(await showAssistantTarget({ href: "/other" }, controller.signal, router)).toBe(false);
  controller.abort();
  expect(await showAssistantTarget(action, controller.signal, router)).toBe(false);
  expect(router.push).not.toHaveBeenCalled();
});

it("supersedes an uncommitted navigation and ignores the late target after Stop", async () => {
  const controller = new AbortController();
  const pending = showAssistantTarget(action, controller.signal, router);
  controller.abort();
  expect(router.replace).toHaveBeenCalledWith("/", { scroll: false });
  history.replaceState(null, "", href);
  const target = section("ai-hoa-requests-hoa1-open");
  await expect(pending).resolves.toBe(false);
  expect(target.scrollIntoView).not.toHaveBeenCalled();
});
