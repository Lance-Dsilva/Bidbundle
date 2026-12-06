import { NextRequest } from "next/server";
import { toFile } from "openai";
import { getOpenAiClient } from "@/lib/server/ai/openai-client";
import { db } from "@/lib/server/db";
import {
  hash,
  reply,
  reserve,
  sameOrigin,
  tokenFor,
} from "@/lib/server/chatty/gate";

export const runtime = "nodejs";
export const maxDuration = 30;
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return reply({ error: "Invalid request origin." }, 403);
  const token = tokenFor(req),
    client = getOpenAiClient();
  if (!token || !client)
    return reply(
      { error: "Open a chat session with voice configured first." },
      503,
    );
  const mode = req.nextUrl.searchParams.get("mode");
  try {
    if (mode === "speak") {
      const id = req.nextUrl.searchParams.get("turn") ?? "";
      if (id.length !== 36) return reply({ error: "Invalid reply." }, 400);
      const turn = await db.chattyTurn.findUnique({
        where: {
          workspace_requestId: { workspace: hash(token), requestId: id },
        },
        select: { answer: true },
      });
      if (!turn) return reply({ error: "Reply unavailable." }, 404);
      if (!(await reserve(req, token, "audio")))
        return reply({ error: "Daily voice allowance reached." }, 429);
      const audio = await client.audio.speech.create(
        {
          model: "gpt-4o-mini-tts",
          voice: "marin",
          input: turn.answer.slice(0, 2200),
          instructions:
            "Warm, clear neighborhood guide. Speak naturally and briefly.",
        },
        { timeout: 18000, maxRetries: 0 },
      );
      return new Response(audio.body, {
        headers: {
          "Content-Type": "audio/mpeg",
          "Cache-Control": "private, no-store",
        },
      });
    }
    const mime = (req.headers.get("content-type") ?? "").split(";")[0];
    const formats: Record<string, string> = {
      "audio/webm": "webm",
      "audio/mp4": "mp4",
      "audio/ogg": "ogg",
    };
    if (mode !== "listen" || !formats[mime] || !req.body)
      return reply({ error: "Unsupported audio." }, 415);
    const chunks: Uint8Array[] = [];
    let bytes = 0;
    const reader = req.body.getReader();
    for (;;) {
      const next = await reader.read();
      if (next.done) break;
      bytes += next.value.length;
      if (bytes > 384000) {
        await reader.cancel();
        return reply({ error: "Recording is too long." }, 413);
      }
      chunks.push(next.value);
    }
    if (!bytes) return reply({ error: "Empty recording." }, 400);
    if (!(await reserve(req, token, "audio")))
      return reply({ error: "Daily voice allowance reached." }, 429);
    const file = await toFile(Buffer.concat(chunks), "turn." + formats[mime], {
      type: mime,
    });
    const transcript = await client.audio.transcriptions.create(
      { model: "gpt-4o-mini-transcribe", file },
      { timeout: 18000, maxRetries: 0 },
    );
    return reply({ text: transcript.text });
  } catch {
    return reply(
      { error: "Voice is temporarily unavailable. You can still type." },
      503,
    );
  }
}
