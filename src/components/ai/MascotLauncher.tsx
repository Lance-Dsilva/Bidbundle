"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type RefObject } from "react";
import styles from "./mascot.module.css";

const SIZE = 64;
const INSET = 8;
const POSITION_KEY = "bundleen.ai.position.v1";
type Point = { x: number; y: number };

function viewport() {
  const view = window.visualViewport;
  return { x: view?.offsetLeft ?? 0, y: view?.offsetTop ?? 0,
    w: view?.width ?? window.innerWidth, h: view?.height ?? window.innerHeight };
}

function limits() {
  const box = viewport();
  return { left: box.x + INSET, top: box.y + INSET,
    width: Math.max(0, box.w - SIZE - 2 * INSET), height: Math.max(0, box.h - SIZE - 2 * INSET) };
}

function clamp(value: number, max: number) {
  return Math.max(0, Math.min(max, value));
}

function fromRatio(point: Point): Point {
  const box = limits();
  return { x: box.left + clamp(point.x, 1) * box.width, y: box.top + clamp(point.y, 1) * box.height };
}

function toRatio(point: Point): Point {
  const box = limits();
  return { x: clamp((point.x - box.left) / (box.width || 1), 1), y: clamp((point.y - box.top) / (box.height || 1), 1) };
}

type Props = {
  launcherRef: RefObject<HTMLButtonElement>;
  hidden: boolean;
  status: string;
  onStart: () => void;
  onStop: () => void;
  onHide: () => void;
  onText: () => void;
  panelId: string;
};

export function MascotLauncher({ launcherRef, hidden, status, onStart, onStop, onHide, onText, panelId }: Props) {
  const ratio = useRef<Point>({ x: 1, y: 0.65 });
  const [position, setPosition] = useState<Point | null>(null);
  const drag = useRef<{ id: number; start: Point; origin: Point; moved: boolean } | null>(null);
  const suppressClick = useRef(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(POSITION_KEY) ?? "null");
      if (Number.isFinite(saved?.x) && Number.isFinite(saved?.y)) ratio.current = saved;
    } catch { /* Storage may be unavailable in private mode. */ }
    const resize = () => setPosition(fromRatio(ratio.current));
    resize();
    window.addEventListener("resize", resize);
    const view = window.visualViewport;
    view?.addEventListener("resize", resize);
    view?.addEventListener("scroll", resize);
    return () => {
      window.removeEventListener("resize", resize);
      view?.removeEventListener("resize", resize);
      view?.removeEventListener("scroll", resize);
    };
  }, []);

  function move(point: Point) {
    ratio.current = toRatio(point);
    setPosition(fromRatio(ratio.current));
  }

  function save() {
    try { localStorage.setItem(POSITION_KEY, JSON.stringify(ratio.current)); } catch { /* Keep the session position. */ }
  }

  function release(event: PointerEvent, canceled = false) {
    const gesture = drag.current;
    if (!gesture || gesture.id !== event.pointerId) return;
    suppressClick.current = gesture.moved || canceled;
    if (gesture.moved) save();
    drag.current = null;
    const button = launcherRef.current;
    if (button?.hasPointerCapture?.(event.pointerId)) button.releasePointerCapture(event.pointerId);
  }

  useEffect(() => {
    function track(event: PointerEvent) {
      const gesture = drag.current;
      if (!gesture || event.pointerId !== gesture.id) return;
      const dx = event.clientX - gesture.start.x, dy = event.clientY - gesture.start.y;
      if (!gesture.moved && Math.hypot(dx, dy) < 6) return;
      gesture.moved = true;
      move({ x: gesture.origin.x + dx, y: gesture.origin.y + dy });
    }
    const up = (event: PointerEvent) => release(event);
    const cancel = (event: PointerEvent) => release(event, true);
    window.addEventListener("pointermove", track);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    return () => {
      window.removeEventListener("pointermove", track);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
    };
    // Gesture state lives in refs; a re-render during a drag must not replace its listeners.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [launcherRef]);

  const box = position ? viewport() : null;
  const trayAbove = !!(position && box && position.y + SIZE + 50 > box.y + box.h - INSET);
  const controlsOffset = box && position
    ? Math.max(box.x + INSET - position.x, Math.min(0, box.x + box.w - INSET - 174 - position.x))
    : 0;

  return (
    <div className={styles.anchor} hidden={hidden}
      style={position ? { left: position.x, top: position.y, right: "auto" } : undefined}>
      <button ref={launcherRef} className={styles.mascot} type="button"
        aria-label="Talk to Bundleen AI" title="Talk to Bundleen AI. Use arrow keys to move."
        aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight"
        onPointerDown={event => {
          if (event.button !== 0 || event.isPrimary === false || drag.current) return;
          suppressClick.current = false;
          drag.current = { id: event.pointerId, start: { x: event.clientX, y: event.clientY }, origin: fromRatio(ratio.current), moved: false };
          event.currentTarget.setPointerCapture?.(event.pointerId);
        }}
        onClick={event => {
          if (event.detail && suppressClick.current) { suppressClick.current = false; return; }
          onStart();
        }}
        onKeyDown={event => {
          const arrows: Record<string, Point> = { ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 },
            ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 } };
          const direction = arrows[event.key];
          if (!direction) return;
          event.preventDefault();
          const step = event.shiftKey ? 64 : 16;
          const current = fromRatio(ratio.current);
          move({ x: current.x + direction.x * step, y: current.y + direction.y * step });
          save();
        }}>
        <Image src="/ai/mascot.png" alt="" draggable={false} width={64} height={64}/>
      </button>
      <div className={styles.tray} data-above={trayAbove}
        style={{ left: controlsOffset }} data-active={Boolean(status)}>
        <div className={styles.controls} role="group" aria-label="Bundleen AI controls">
          <button type="button" onClick={onStop}>Stop</button>
          <button type="button" onClick={onHide}>Cancel</button>
          <button type="button" aria-controls={panelId} aria-haspopup="dialog" onClick={onText}>Text</button>
        </div>
      </div>
      <span className={styles.status} role="status" style={{ left: controlsOffset }}
        data-above-tray={trayAbove} data-below={!!(position && box && position.y < box.y + 64)}>{status}</span>
    </div>
  );
}
