"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AiNavigationAction } from "@/lib/ai-navigation";

export type AiMessageRole = "user" | "assistant";
export type AiChatMessage = { id: string; role: AiMessageRole; content: string; pending?: boolean };
export type AiSource = { type: "data" | "doc"; label: string; href?: string };
export type AiChatStatus = "idle" | "loading" | "streaming" | "error";

type StreamEvent =
  | { type: "delta"; text: string }
  | { type: "tool"; name: string }
  | { type: "action"; action: AiNavigationAction }
  | { type: "done"; conversationId: string; sources: AiSource[] }
  | { type: "error"; message: string };

type Options = {
  enabled?: boolean;
  onAction?: (action: AiNavigationAction, signal: AbortSignal) => Promise<boolean>;
};
type Turn = { controller: AbortController; replyId: string };
const GENERIC_ERROR = "Something went wrong. Please try again.";

function currentDashboardContext() {
  if (window.location.pathname !== "/app/hoa/dashboard") return;
  const params = new URLSearchParams(window.location.search);
  const current = document.getElementById("ai-hoa-context")?.dataset;
  const communityId = params.get("community") || current?.communityId;
  const requestId = params.get("request") || current?.requestId;
  return { communityId, requestId };
}

export function useBundleenAi({ enabled = true, onAction }: Options = {}) {
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [status, setStatus] = useState<AiChatStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [sources, setSources] = useState<AiSource[]>([]);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const lastMessageRef = useRef<string | null>(null);
  const turn = useRef<Turn | null>(null);
  const displayedAction = useRef<AbortController | null>(null);
  const clearing = useRef<Promise<void> | null>(null);
  const history = useRef<Promise<void> | null>(null);
  const historyController = useRef<AbortController | null>(null);
  const actionHandler = useRef(onAction);
  actionHandler.current = onAction;

  const loadHistory = useCallback(() => {
    if (history.current) return history.current;
    const controller = new AbortController();
    historyController.current = controller;
    history.current = (async () => {
      try {
        const res = await fetch("/api/ai/history", { signal: controller.signal });
        if (!res.ok) return;
        const data: { messages?: AiChatMessage[] } = await res.json();
        if (!controller.signal.aborted) {
          setMessages((local) => [...(data.messages ?? []), ...local]);
        }
      } catch {
        // History is best effort. Sending a new message is still available.
      } finally {
        if (!controller.signal.aborted) setHistoryLoaded(true);
      }
    })();
    return history.current;
  }, []);

  useEffect(() => {
    if (enabled) void loadHistory();
  }, [enabled, loadHistory]);

  useEffect(() => () => {
    historyController.current?.abort();
    history.current = null;
    displayedAction.current?.abort();
    turn.current?.controller.abort();
    turn.current = null;
  }, []);

  const stop = useCallback(() => {
    displayedAction.current?.abort();
    displayedAction.current = null;
    const active = turn.current;
    if (!active) return;
    turn.current = null;
    active.controller.abort();
    setMessages((prev) => prev.filter((m) => m.id !== active.replyId));
    setStatus("idle");
  }, []);

  const performSend = useCallback(async (
    text: string, appendUser: boolean, onTool?: (name: string) => void,
  ): Promise<string | undefined> => {
    if (!text || turn.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    displayedAction.current?.abort();
    displayedAction.current = null;
    const id = crypto.randomUUID();
    const replyId = `local-assistant-${id}`;
    turn.current = { controller, replyId };
    lastMessageRef.current = text;
    setError(null);
    setSources([]);
    setMessages((prev) => [
      ...prev,
      ...(appendUser ? [{ id: `local-user-${id}`, role: "user" as const, content: text }] : []),
      { id: replyId, role: "assistant", content: "", pending: true },
    ]);
    setStatus("loading");

    try {
      // Keep a late history response ahead of this turn and avoid fetching its user row twice.
      await loadHistory();
      signal.throwIfAborted();
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, context: currentDashboardContext() }),
        signal,
      });
      signal.throwIfAborted();
      if (!response.ok || !response.body) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error ?? (response.status === 429
          ? "You've reached the message limit for now. Please try again shortly." : GENERIC_ERROR));
      }

      setStatus("streaming");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let assistantText = "";
      let completed = false;
      let missedTarget = false;
      for (;;) {
        const { done, value } = await reader.read();
        signal.throwIfAborted();
        buffer += decoder.decode(value, { stream: !done });
        const lines = buffer.split("\n");
        buffer = done ? "" : lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line) as StreamEvent;
          if (event.type === "delta") {
            assistantText += event.text;
            const snapshot = assistantText;
            setMessages((prev) => prev.map((m) => m.id === replyId ? { ...m, content: snapshot } : m));
          } else if (event.type === "action" && actionHandler.current) {
            displayedAction.current = controller;
            missedTarget = !(await actionHandler.current(event.action, signal)) || missedTarget;
            signal.throwIfAborted();
          } else if (event.type === "tool") {
            onTool?.(event.name);
          } else if (event.type === "done") {
            setSources(event.sources ?? []);
            completed = true;
          } else if (event.type === "error") {
            throw new Error(event.message);
          }
        }
        if (done) break;
      }
      if (!completed) throw new Error("The connection ended before the reply was complete.");
      if (missedTarget) assistantText += "\n\nI couldn't highlight that section on this page.";
      setMessages((prev) => prev.map((m) =>
        m.id === replyId ? { ...m, content: assistantText, pending: false } : m));
      setStatus("idle");
      return assistantText;
    } catch (err) {
      if (signal.aborted) return;
      controller.abort();
      setMessages((prev) => prev.filter((m) => m.id !== replyId));
      setError(err instanceof Error ? err.message : GENERIC_ERROR);
      setStatus("error");
    } finally {
      if (turn.current?.controller === controller) turn.current = null;
    }
  }, [loadHistory]);

  const send = useCallback((text: string, onTool?: (name: string) => void) =>
    performSend(text.trim(), true, onTool), [performSend]);

  const retry = useCallback(() => {
    if (lastMessageRef.current) void performSend(lastMessageRef.current, false);
  }, [performSend]);

  const clear = useCallback(async () => {
    stop();
    historyController.current?.abort();
    setMessages([]);
    setSources([]);
    setError(null);
    setStatus("idle");
    setHistoryLoaded(true);
    lastMessageRef.current = null;
    if (clearing.current) return clearing.current;
    const deletion = (async () => {
      try {
        await fetch("/api/ai/memory", { method: "DELETE" });
      } catch {
        // The local thread still resets.
      }
    })();
    clearing.current = deletion;
    // A follow-up turn must not be inserted into the conversation being deleted.
    history.current = deletion;
    await deletion;
    clearing.current = null;
  }, [stop]);

  return { messages, status, error, sources, historyLoaded, send, retry, clear, stop };
}
