"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { ChattyReply } from "@/lib/chatty";
import { Guide } from "./Guide";
import { Widget } from "./Widget";

async function checked(response: Response) {
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(
      body.error || "The guide is unavailable. Please try again.",
    );
  }
  return response;
}
export function Workspace({
  agent,
  initial,
}: {
  agent: boolean;
  initial: string;
}) {
  const [turns, setTurns] = useState<ChattyReply[]>([]),
    [input, setInput] = useState(initial),
    [pending, setPending] = useState(""),
    [error, setError] = useState("");
  const [ready, setReady] = useState(false),
    [recording, setRecording] = useState(false),
    [speaking, setSpeaking] = useState(false);
  const [muted, setMuted] = useState(false),
    [details, setDetails] = useState(true);
  const muteRef = useRef(false),
    active = useRef(true),
    busy = useRef(false),
    audio = useRef<HTMLAudioElement | null>(null),
    rec = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null),
    timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const controller = useRef<AbortController | null>(null),
    end = useRef<HTMLDivElement>(null);
  const retry = useRef<{ question: string; id: string } | null>(null);
  const stopAudio = () => {
    if (audio.current) {
      audio.current.pause();
      URL.revokeObjectURL(audio.current.src);
      audio.current = null;
    }
    if (active.current) setSpeaking(false);
  };
  useEffect(() => {
    active.current = true;
    const abort = new AbortController();
    fetch("/api/chatty/chat", { cache: "no-store", signal: abort.signal })
      .then(checked)
      .then((r) => r.json())
      .then((r) => {
        if (active.current) {
          setTurns(r.turns);
          setReady(true);
        }
      })
      .catch((e) => {
        if (!abort.signal.aborted) setError(e.message);
      });
    return () => {
      active.current = false;
      abort.abort();
      controller.current?.abort();
      clearTimeout(timer.current);
      if (rec.current?.state === "recording") rec.current.stop();
      stream.current?.getTracks().forEach((t) => t.stop());
      stopAudio();
    };
  }, []);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [turns, pending]);
  async function send(text: string) {
    const question = text.trim();
    if (!ready || !question || busy.current || recording) return;
    busy.current = true;
    stopAudio();
    setError("");
    setPending(question);
    setInput("");
    const abort = new AbortController();
    controller.current = abort;
    const id =
      retry.current?.question === question
        ? retry.current.id
        : crypto.randomUUID();
    retry.current = { question, id };
    let saved = false;
    try {
      const response = await checked(
        await fetch("/api/chatty/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: question, requestId: id }),
          signal: abort.signal,
        }),
      );
      const result: ChattyReply = await response.json();
      setTurns((old) =>
        old.some((t) => t.requestId === id) ? old : [...old, result],
      );
      setPending("");
      retry.current = null;
      saved = true;
      if (agent && !muteRef.current) {
        const speech = await checked(
          await fetch("/api/chatty/voice?mode=speak&turn=" + id, {
            method: "POST",
            signal: abort.signal,
          }),
        );
        const blob = await speech.blob();
        if (!active.current || muteRef.current) return;
        const player = new Audio(URL.createObjectURL(blob));
        audio.current = player;
        player.onended = stopAudio;
        await player.play();
        setSpeaking(true);
      }
    } catch (e) {
      if (active.current && !abort.signal.aborted) {
        setError(e instanceof Error ? e.message : "Please try again.");
        if (!saved) setInput(question);
      }
    } finally {
      busy.current = false;
      if (active.current) setPending("");
    }
  }
  async function microphone() {
    if (rec.current?.state === "recording") {
      rec.current.stop();
      return;
    }
    if (busy.current || !ready) return;
    busy.current = true;
    stopAudio();
    setError("");
    try {
      if (!window.MediaRecorder || !navigator.mediaDevices)
        throw new Error(
          "This browser cannot record. You can type your question.",
        );
      const media = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!active.current) {
        media.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = media;
      const mime = [
        "audio/webm;codecs=opus",
        "audio/mp4",
        "audio/ogg;codecs=opus",
      ].find((x) => MediaRecorder.isTypeSupported(x));
      if (!mime)
        throw new Error("Voice recording is unsupported in this browser.");
      const recorder = new MediaRecorder(media, {
          mimeType: mime,
          audioBitsPerSecond: 32000,
        }),
        chunks: Blob[] = [];
      rec.current = recorder;
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      recorder.onstop = async () => {
        clearTimeout(timer.current);
        media.getTracks().forEach((t) => t.stop());
        rec.current = null;
        if (!active.current) return;
        setRecording(false);
        setPending("Transcribing…");
        const abort = new AbortController();
        controller.current = abort;
        try {
          const response = await checked(
            await fetch("/api/chatty/voice?mode=listen", {
              method: "POST",
              headers: { "Content-Type": mime },
              body: new Blob(chunks, { type: mime }),
              signal: abort.signal,
            }),
          );
          const { text } = await response.json();
          if (!text?.trim()) throw new Error("No speech detected. Try again.");
          busy.current = false;
          setPending("");
          await send(text);
        } catch (e) {
          if (active.current && !abort.signal.aborted)
            setError(e instanceof Error ? e.message : "Could not transcribe.");
        } finally {
          busy.current = false;
          if (active.current) setPending("");
        }
      };
      recorder.start();
      setRecording(true);
      timer.current = setTimeout(() => {
        if (recorder.state === "recording") recorder.stop();
      }, 20000);
    } catch (e) {
      stream.current?.getTracks().forEach((t) => t.stop());
      busy.current = false;
      if (active.current)
        setError(e instanceof Error ? e.message : "Microphone unavailable.");
    }
  }
  async function saveDraft(turn: ChattyReply, note: string) {
    await checked(
      await fetch("/api/chatty/chat", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestId: turn.requestId,
          previous: turn.widget?.note,
          note,
        }),
      }),
    );
    setTurns((rows) =>
      rows.map((row) =>
        row.requestId === turn.requestId && row.widget
          ? { ...row, widget: { ...row.widget, note } }
          : row,
      ),
    );
  }
  const latest = turns.at(-1);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void send(input);
  };
  return (
    <main className={"ct-space " + (agent ? "ct-agent" : "ct-chat")}>
      <header className="ct-nav">
        <Link className="ct-brand" href="/chatty">
          <img src="/bundleen/brand/bundleen-company-icon.svg" alt="" />
          Bundleen
        </Link>
        <nav>
          <span>Cedar Grove · Sample workspace</span>
        </nav>
        <Link className="ct-dashboard" href="/app/hoa/dashboard">
          Open dashboard ↗
        </Link>
      </header>
      <section className="ct-work">
        {agent ? (
          <div className="ct-stage">
            <div className="ct-persona">
              <Guide speaking={speaking} />
              <small>
                {recording
                  ? "Listening"
                  : speaking
                    ? "Speaking"
                    : "Agent mode · AI voice"}
              </small>
              <p>
                {pending
                  ? "Working on your question…"
                  : latest?.answer ||
                    "What would you like to know about the pool bids?"}
              </p>
            </div>
            {latest?.widget && (
              <div className="ct-evidence">
                <button
                  aria-expanded={details}
                  onClick={() => setDetails(!details)}
                >
                  {details ? "Hide details" : "Show details"}
                </button>
                {details && <Widget data={latest.widget} />}
              </div>
            )}
          </div>
        ) : (
          <div className="ct-history" aria-label="Conversation">
            {!turns.length && !pending ? (
              <div className="ct-welcome">
                <Guide />
                <small>Neighborhood Guide</small>
                <h1>
                  Where shall <em>we start?</em>
                </h1>
                <button
                  onClick={() => void send("Compare the two pool bids.")}
                  disabled={!ready}
                >
                  Compare the pool bids ↗
                </button>{" "}
                <button
                  onClick={() => void send("Who can start sooner?")}
                  disabled={!ready}
                >
                  Who can start sooner? ↗
                </button>
              </div>
            ) : (
              turns.map((t, i) => (
                <section className="ct-turn" key={t.requestId}>
                  <p className="ct-user">{t.question}</p>
                  <small>Bundleen guide</small>
                  <p>{t.answer}</p>
                  {t.widget &&
                    (i === turns.length - 1 ? (
                      <Widget
                        data={t.widget}
                        onSave={(note) => saveDraft(t, note)}
                      />
                    ) : (
                      <details>
                        <summary>Earlier result</summary>
                        <Widget data={t.widget} />
                      </details>
                    ))}
                </section>
              ))
            )}
            {pending && <p role="status">Checking your request…</p>}
            <div ref={end} />
          </div>
        )}
        <div className="ct-dock">
          {error && (
            <p role="alert">
              {error}{" "}
              {!ready && (
                <button onClick={() => location.reload()}>Retry</button>
              )}
            </p>
          )}
          <form onSubmit={submit}>
            <input
              aria-label="Message Bundleen"
              maxLength={1500}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                agent
                  ? "Type or use the microphone…"
                  : "Ask about your community…"
              }
            />
            <button
              disabled={!ready || !!pending || recording || !input.trim()}
            >
              Send ↑
            </button>
          </form>
          <div className="ct-controls">
            {agent ? (
              <>
                <Link href="/chatty/chat">← Chat</Link>
                <button
                  disabled={!ready || !!pending}
                  onClick={() => void microphone()}
                >
                  {recording ? "Finish question" : "Speak"}
                </button>
                <button
                  aria-pressed={muted}
                  onClick={() => {
                    muteRef.current = !muted;
                    setMuted(!muted);
                    if (!muted) stopAudio();
                  }}
                >
                  {muted ? "Unmute" : "Mute"}
                </button>
                {speaking && <button onClick={stopAudio}>Interrupt</button>}
              </>
            ) : (
              <Link href="/chatty/agent">▥　Agent mode</Link>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
