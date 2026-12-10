"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { useBundleenAi } from "./useBundleenAi";

type VoiceStatus = "idle" | "starting" | "listening" | "thinking" | "speaking" | "error";
type Conversation = Pick<ReturnType<typeof useBundleenAi>, "send" | "stop">;
type RecognitionResult = { isFinal: boolean; 0: { transcript: string } };
type ResultEvent = { resultIndex: number; results: ArrayLike<RecognitionResult> };

// Browser DOM typings currently omit both recognition constructors.
type Recognition = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onresult: ((event: ResultEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  start(): void;
  abort(): void;
};

type SpeechWindow = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};

const TOOL_ACK: Record<string, string> = {
  prepare_hoa_request: "Let me prepare a draft for your review.",
  show_workspace: "Let me look that up for you.",
  get_service_requests: "Let me pull up your requests.",
  get_request_bids: "Let me look up those bids.",
  get_hoa_overview: "Let me check your community dashboard.",
  get_service_schedule: "Let me check your schedule.",
  get_provider_pipeline: "Let me check your pipeline.",
  get_admin_operations_summary: "Let me check the operations summary.",
  search_bundleen_help: "Let me check the help guide.",
};

function normalizedSpeech(text: string) {
  return text.toLocaleLowerCase().replace(/[^\p{L}\p{N}\s]/gu, "").replace(/\s+/g, " ").trim();
}

export function useBundleenVoice({ send, stop: stopChat }: Conversation) {
  const [status, setStatus] = useState<VoiceStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const recognition = useRef<Recognition | null>(null);
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);
  const generation = useRef(0);

  const release = useCallback(() => {
    ++generation.current;
    const mic = recognition.current;
    recognition.current = null;
    if (mic) {
      mic.onstart = mic.onend = mic.onerror = mic.onresult = null;
      mic.abort();
    }
    if (utterance.current) {
      utterance.current.onend = utterance.current.onerror = null;
      utterance.current = null;
      window.speechSynthesis.cancel();
    }
    stopChat();
  }, [stopChat]);

  const stop = useCallback(() => {
    release();
    setStatus("idle");
    setError(null);
  }, [release]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "hidden" && recognition.current) stop();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      release();
    };
  }, [release, stop]);

  const start = useCallback(() => {
    release();
    setError(null);
    const browser = window as SpeechWindow;
    const Constructor = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    const fail = (message: string) => {
      release();
      setError(message);
      setStatus("error");
    };
    if (!Constructor || !window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      fail("Voice is unavailable in this browser. Choose Text to chat.");
      return;
    }
    const mic = new Constructor();
    recognition.current = mic;
    mic.continuous = true;
    mic.interimResults = true;
    mic.lang = document.documentElement.lang || navigator.language || "en-US";
    let busy = false;
    let lastPlayback = "";
    let echoUntil = 0;
    let restartAvailable = true;
    const live = () => recognition.current === mic;

    const cancelPlayback = () => {
      const speech = utterance.current;
      if (!speech) return;
      speech.onend = speech.onerror = null;
      utterance.current = null;
      echoUntil = Date.now() + 500;
      window.speechSynthesis.cancel();
    };

    const speak = (text: string, final: boolean) => {
      cancelPlayback();
      const speech = new SpeechSynthesisUtterance(text);
      speech.lang = mic.lang;
      utterance.current = speech;
      lastPlayback = normalizedSpeech(text);
      speech.onend = () => {
        if (!live() || utterance.current !== speech) return;
        utterance.current = null;
        echoUntil = Date.now() + 500;
        if (final) busy = false;
        setStatus(final ? "listening" : "thinking");
      };
      speech.onerror = () => {
        if (live() && utterance.current === speech) fail("Audio playback stopped. Choose Text to read the reply.");
      };
      setStatus("speaking");
      window.speechSynthesis.speak(speech);
    };

    const submit = async (text: string) => {
      busy = true;
      const turn = ++generation.current;
      const current = () => live() && generation.current === turn;
      let acknowledged = false;
      setStatus("thinking");
      const reply = await send(text, (name) => {
        const ack = TOOL_ACK[name];
        if (ack && current() && !acknowledged) {
          acknowledged = true;
          speak(ack, false);
        }
      });
      if (!current()) return;
      if (reply?.trim()) speak(reply, true);
      else fail("I couldn't finish that turn. Choose Text to see the conversation or try again.");
    };

    mic.onstart = () => {
      if (live() && !busy) setStatus("listening");
    };
    mic.onresult = (event) => {
      if (!live()) return;
      let finals = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const text = result[0].transcript.trim();
        const words = normalizedSpeech(text);
        if (!words) continue;
        // Laptop speakers may feed an assistant phrase straight back into recognition.
        // A different interim phrase interrupts playback even before the final transcript.
        if ((utterance.current || Date.now() < echoUntil) && (` ${lastPlayback} `).includes(` ${words} `)) continue;
        restartAvailable = true;
        if (busy) {
          busy = false;
          ++generation.current;
          cancelPlayback();
          stopChat();
          setStatus("listening");
        }
        if (result.isFinal) finals += ` ${text}`;
      }
      if (finals.trim()) void submit(finals.trim());
    };
    mic.onerror = ({ error: reason }) => {
      if (!live()) return;
      if (reason === "no-speech" && busy) return;
      const message = reason === "not-allowed" || reason === "service-not-allowed"
        ? "Microphone permission was denied. Allow microphone access or choose Text."
        : reason === "audio-capture" ? "No microphone is available. Connect one or choose Text."
        : reason === "no-speech" ? "No speech was heard. Start voice again or choose Text."
        : "Voice recognition stopped. Start voice again or choose Text.";
      fail(message);
    };
    mic.onend = () => {
      if (!live()) return;
      if (busy && restartAvailable) {
        restartAvailable = false;
        try {
          mic.start();
          return;
        } catch { /* The service ended the microphone session. */ }
      }
      stop();
    };
    // The browser requests microphone permission as part of this user gesture.
    try {
      setStatus("starting");
      mic.start();
    } catch {
      fail("Couldn't start the microphone. Check browser permissions or choose Text.");
    }
  }, [release, send, stop, stopChat]);

  return { status, error, start, stop };
}
