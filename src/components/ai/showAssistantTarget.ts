import styles from "./mascot.module.css";
import { requestDraftEvent, resolveAiNavigation } from "@/lib/ai-navigation";

export async function showAssistantTarget(action: unknown, signal: AbortSignal, router: { push: (href: string, options: { scroll: false }) => void; replace: (href: string, options: { scroll: false }) => void }): Promise<boolean> {
  const destination = resolveAiNavigation(action);
  if (!destination || signal.aborted) return false;
  const url = new URL(destination.href, window.location.origin);
  const atDestination = () => window.location.pathname === url.pathname && window.location.search === url.search;

  const previousUrl = window.location.pathname + window.location.search + window.location.hash;
  const navigating = !atDestination();
  const targetId = destination.target;

  return new Promise(resolve => {
    let observer: MutationObserver;
    let deadline: ReturnType<typeof setTimeout>;
    function finish(shown: boolean) {
      observer.disconnect();
      clearTimeout(deadline);
      signal.removeEventListener("abort", cancel);
      resolve(shown);
    }
    function cancel() {
      // Supersede a pending App Router navigation before its server payload commits.
      if (navigating && window.location.pathname + window.location.search + window.location.hash === previousUrl) {
        router.replace(previousUrl, { scroll: false });
      }
      finish(false);
    }
    function locate() {
      if (signal.aborted) return cancel();
      if (!atDestination()) return;
      const element = document.getElementById(targetId);
      if (!element) return;
      if (destination?.draft) element.dispatchEvent(new CustomEvent(requestDraftEvent, { detail: destination.draft }));
      element.scrollIntoView({ block: "center", behavior: "instant" });
      element.classList.add(styles.highlight);
      const remove = () => {
        clearTimeout(timer);
        element.classList.remove(styles.highlight);
        signal.removeEventListener("abort", remove);
      };
      const timer = setTimeout(remove, 6000);
      signal.addEventListener("abort", remove, { once: true });
      finish(true);
    }
    observer = new MutationObserver(locate);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["id"] });
    deadline = setTimeout(cancel, 10000);
    signal.addEventListener("abort", cancel, { once: true });
    if (navigating) router.push(destination.href, { scroll: false });
    locate();
  });
}
