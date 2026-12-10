"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useId, useRef, useState } from "react";

import { useRouter } from "next/navigation";
import { useBundleenAi } from "@/hooks/useBundleenAi";
import { useBundleenVoice } from "@/hooks/useBundleenVoice";
import { resolveAiNavigation } from "@/lib/ai-navigation";
import { MascotLauncher } from "./MascotLauncher";
import { showAssistantTarget } from "./showAssistantTarget";
import styles from "./mascot.module.css";
import type { BundleenAiPanelProps } from "@/components/ai/BundleenAiPanel";

/**
 * The panel (message history, streaming, composer) is only downloaded once the
 * widget is actually opened — closed pages never pay for it.
 */
const LazyBundleenAiPanel = dynamic<BundleenAiPanelProps>(
  () => import("@/components/ai/BundleenAiPanel").then((mod) => mod.BundleenAiPanel),
  {
    ssr: false,
    loading: () => (
      <div className="bb-ai-panel-loading" role="status" aria-live="polite">
        Loading Bundleen AI…
      </div>
    ),
  },
);

const VOICE_LABELS: Record<string, string> = {
  starting: "Starting microphone…", listening: "Listening…", thinking: "Working…", speaking: "Speaking…",
};
const HIDDEN_KEY = "bundleen.ai.hidden";
const MOBILE_QUERY = "(max-width: 767px)";

function focusableIn(container: HTMLElement): HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((el) => el.offsetParent !== null);
}

export type BundleenAiWidgetProps = {
  /** Short prompt chips shown above the composer — pass role-tailored ones where useful. */
  suggestions?: string[];
  subtitle?: string;
};

/**
 * The single global "Open Bundleen AI" launcher + floating panel, mounted once
 * per authenticated shell. Reuses `useBundleenAi`/`BundleenAiPanel` — the same
 * conversation and `/api/ai/*` endpoints as everywhere else — it only adds the
 * launcher chrome, responsive presentation, and dialog accessibility around them.
 */
export function BundleenAiWidget({ suggestions, subtitle }: BundleenAiWidgetProps) {
  const [open, setOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const launcherRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const router = useRouter();
  const [activated, setActivated] = useState(false);
  const [hidden, setHidden] = useState(false);
  const restoreRef = useRef<HTMLButtonElement>(null);
  const focusRestored = useRef(false);
  const focusRestoreControl = useRef(false);
  const onAction = useCallback((action: unknown, signal: AbortSignal) => {
    const destination = resolveAiNavigation(action);
    if (!destination || signal.aborted) return Promise.resolve(false);
    // Uncover the destination when a text request comes from the mobile modal.
    if (isMobile) {
      restoreLauncherFocus.current = true;
      setOpen(false);
    }
    return showAssistantTarget(action, signal, router);
  }, [isMobile, router]);
  const chat = useBundleenAi({ enabled: activated, onAction });
  const voice = useBundleenVoice(chat);
  const titleId = useId();
  const panelId = useId();
  const restoreLauncherFocus = useRef(false);

  useEffect(() => {
    const mql = window.matchMedia(MOBILE_QUERY);
    const update = () => setIsMobile(mql.matches);
    update();
    mql.addEventListener("change", update);
    return () => mql.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    try { setHidden(sessionStorage.getItem(HIDDEN_KEY) === "1"); } catch { /* Use in-memory state. */ }
  }, []);

  function changeHidden(value: boolean) {
    focusRestoreControl.current = value;
    focusRestored.current = !value;
    try {
      if (value) sessionStorage.setItem(HIDDEN_KEY, "1");
      else sessionStorage.removeItem(HIDDEN_KEY);
    } catch { /* Use in-memory state. */ }
    setHidden(value);
  }

  useEffect(() => {
    if (hidden && focusRestoreControl.current) {
      focusRestoreControl.current = false;
      restoreRef.current?.focus();
    }
    else if (focusRestored.current) {
      focusRestored.current = false;
      launcherRef.current?.focus();
    }
  }, [hidden]);

  const close = () => {
    restoreLauncherFocus.current = true;
    setOpen(false);
  };

  useEffect(() => {
    if (open) panelRef.current?.focus();
    else if (restoreLauncherFocus.current) {
      restoreLauncherFocus.current = false;
      launcherRef.current?.focus();
    }
  }, [open]);

  // Escape closes from anywhere while open.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Desktop: an outside click dismisses the popover without trapping focus —
  // the page behind it stays keyboard-safe the whole time.
  useEffect(() => {
    if (!open || isMobile) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (panelRef.current?.contains(target) || launcherRef.current?.contains(target)) return;
      close();
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, isMobile]);

  // Mobile: the sheet is a true modal — lock background scroll and trap Tab.
  useEffect(() => {
    if (!open || !isMobile) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || !panelRef.current) return;
      const focusable = focusableIn(panelRef.current);
      if (focusable.length === 0) {
        event.preventDefault();
        panelRef.current.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, isMobile]);

  return (
    <div className="bb-ai-widget">
      {open && isMobile ? <div className="bb-ai-backdrop" aria-hidden onClick={close} /> : null}

      {open ? (
        <div
          ref={panelRef}
          id={panelId}
          role="dialog"
          aria-modal={isMobile || undefined}
          aria-labelledby={titleId}
          tabIndex={-1}
          className={isMobile ? "bb-ai-sheet" : "bb-ai-popover"}
        >
          <LazyBundleenAiPanel chat={chat} suggestions={suggestions} subtitle={subtitle} onClose={close} titleId={titleId} />
        </div>
      ) : null}

      {hidden ? (
        <button ref={restoreRef} type="button" className={styles.restore}
          onClick={() => changeHidden(false)}>
          Restore Bundleen AI
        </button>
      ) : null}
      <MascotLauncher launcherRef={launcherRef} panelId={panelId} hidden={open || hidden}
        status={voice.error || VOICE_LABELS[voice.status] || ""}
        onStart={() => { setActivated(true); voice.start(); }}
        onStop={voice.stop}
        onHide={() => { voice.stop(); changeHidden(true); }}
        onText={() => { voice.stop(); setActivated(true); setOpen(true); }}
      />
    </div>
  );
}
