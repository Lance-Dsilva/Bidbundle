// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { useBundleenAi } from "@/hooks/useBundleenAi";
import { useBundleenVoice } from "@/hooks/useBundleenVoice";

class FakeRecognition {
  static latest: FakeRecognition;
  constructor() { FakeRecognition.latest = this; }
  onresult?: (event: unknown) => void;
  onerror?: (event: { error: string }) => void;
  abort = vi.fn();
  start = vi.fn();
  hear(transcript: string, isFinal = true) {
    this.onresult?.({ resultIndex: 0, results: [{ isFinal, 0: { transcript } }] });
  }
}

class FakeSpeech {
  constructor(public text: string) {}
  onend?: () => void;
}

function setupSpeech() {
  const synth = { speak: vi.fn<(speech: FakeSpeech) => void>(), cancel: vi.fn() };
  vi.stubGlobal("SpeechRecognition", FakeRecognition);
  vi.stubGlobal("SpeechSynthesisUtterance", FakeSpeech);
  vi.stubGlobal("speechSynthesis", synth);
  return synth;
}

function reply(text: string) {
  return new Response([
    { type: "tool", name: "get_service_requests" },
    { type: "delta", text },
    { type: "done", conversationId: "c", sources: [] },
  ].map((event) => JSON.stringify(event)).join("\n"));
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("loads the same history for text and voice, speaks only an actual tool acknowledgment, and interrupts on interim user speech", async () => {
  const synth = setupSpeech();
  const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
    if (url.endsWith("/history")) return Response.json({ messages: [{ role: "user", content: "Earlier", id: "1" }] });
    return reply(JSON.parse(String(init?.body)).message === "My requests" ? "Your request is pending." : "Here are your bids.");
  });
  vi.stubGlobal("fetch", fetcher);
  const { result } = renderHook(() => {
    const chat = useBundleenAi({ enabled: false });
    const voice = useBundleenVoice(chat);
    return { chat, voice };
  });
  act(() => result.current.voice.start());
  const mic = FakeRecognition.latest;
  expect(fetcher).not.toHaveBeenCalled();
  act(() => mic.hear("My requests"));
  await waitFor(() => expect(synth.speak.mock.calls.map(([s]) => s.text)).toEqual([
    "Let me pull up your requests.", "Your request is pending.",
  ]));
  // Speaker echo doesn't turn into a request to the model.
  act(() => mic.hear("your request", false));
  expect(result.current.voice.status).toBe("speaking");
  const cancellations = synth.cancel.mock.calls.length;
  act(() => mic.hear("Compare", false));
  expect(synth.cancel).toHaveBeenCalledTimes(cancellations + 1);
  expect(result.current.voice.status).toBe("listening");
  act(() => mic.hear("Compare bids"));
  await waitFor(() => expect(result.current.chat.messages.at(-1)?.content).toBe("Here are your bids."));
  act(() => result.current.voice.stop());
  expect(mic.abort).toHaveBeenCalled();
  expect(result.current.chat.messages.map((m) => m.content)).toEqual([
    "Earlier", "My requests", "Your request is pending.", "Compare bids", "Here are your bids.",
  ]);
  await act(async () => { await result.current.chat.send("Follow up in text"); });
  expect(synth.speak).toHaveBeenCalledTimes(4);
});

it("permission denial releases recognition; stop and unmount invalidate outstanding callbacks", async () => {
  const synth = setupSpeech();
  let finish!: (text: string) => void;
  const chat = { send: vi.fn(() => new Promise<string>((resolve) => { finish = resolve; })), stop: vi.fn() };
  const { result, unmount } = renderHook(() => useBundleenVoice(chat));
  act(() => result.current.start());
  const denied = FakeRecognition.latest;
  act(() => denied.onerror?.({ error: "not-allowed" }));
  expect(denied.abort).toHaveBeenCalled();
  expect(result.current.error).toMatch(/permission was denied/);
  act(() => result.current.start());
  const mic = FakeRecognition.latest;
  act(() => mic.hear("first"));
  act(() => result.current.stop());
  await act(async () => finish("stale"));
  expect(synth.speak).not.toHaveBeenCalled();
  expect(mic.abort).toHaveBeenCalled();
  act(() => result.current.start());
  const last = FakeRecognition.latest;
  act(() => last.hear("second"));
  unmount();
  await act(async () => finish("also stale"));
  expect(last.abort).toHaveBeenCalled();
  expect(synth.speak).not.toHaveBeenCalled();
});

it("aborts pending chat and ignores late stream events, including navigation", async () => {
  let sink!: ReadableStreamDefaultController<Uint8Array>;
  let signal: AbortSignal | null | undefined;
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    if (url.endsWith("/history")) return Response.json({ messages: [] });
    signal = init?.signal;
    return new Response(new ReadableStream({ start(controller) { sink = controller; } }));
  }));
  const onAction = vi.fn();
  const { result } = renderHook(() => useBundleenAi({ onAction }));
  act(() => { void result.current.send("requests"); });
  await waitFor(() => expect(result.current.status).toBe("streaming"));
  act(() => result.current.stop());
  expect(signal?.aborted).toBe(true);
  await act(async () => {
    sink.enqueue(new TextEncoder().encode('{"type":"action","action":{}}\n{"type":"delta","text":"stale"}\n'));
    sink.close();
  });
  expect(onAction).not.toHaveBeenCalled();
  expect(result.current.messages.map((m) => m.content)).toEqual(["requests"]);
  expect(result.current.status).toBe("idle");
});

it("waits for Clear memory before posting the next voice or text turn", async () => {
  let deleted!: () => void;
  const posted: string[] = [];
  const fetcher = vi.fn(async (url: string, options?: RequestInit) => {
    if (url.endsWith("/memory")) {
      await new Promise<void>((resolve) => { deleted = resolve; });
      return new Response(null, { status: 204 });
    }
    if (url.endsWith("/history")) return Response.json({ messages: [] });
    posted.push(JSON.parse(String(options?.body)).message);
    return reply("A fresh reply");
  });
  vi.stubGlobal("fetch", fetcher);
  const { result } = renderHook(() => useBundleenAi());
  await waitFor(() => expect(result.current.historyLoaded).toBe(true));
  act(() => {
    void result.current.clear();
    void result.current.clear();
    void result.current.send("Fresh turn");
  });
  await act(async () => {});
  expect(posted).toEqual([]);
  expect(fetcher.mock.calls.filter(([url]) => url.endsWith("/memory"))).toHaveLength(1);
  await act(async () => deleted());
  expect(posted).toEqual(["Fresh turn"]);
  expect(result.current.messages.at(-1)?.content).toBe("A fresh reply");
});
