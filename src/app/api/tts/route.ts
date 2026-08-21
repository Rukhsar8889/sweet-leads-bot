import type { NextRequest } from "next/server";
import { Readable } from "node:stream";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import { checkRateLimit } from "@/lib/ai/guardrails";

export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_TTS_LENGTH = 2000;
const DEFAULT_VOICE = "en-IN-NeerjaNeural";

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") ?? "local";
  if (!checkRateLimit(`tts:${ip}`)) {
    return new Response("Too many requests, please slow down.", {
      status: 429,
    });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return new Response("Invalid JSON body", { status: 400 });
  }

  const { text, voice } = (body ?? {}) as { text?: unknown; voice?: unknown };
  if (typeof text !== "string" || !text.trim()) {
    return new Response("text is required", { status: 400 });
  }
  if (text.length > MAX_TTS_LENGTH) {
    return new Response(`text exceeds ${MAX_TTS_LENGTH} characters`, {
      status: 400,
    });
  }

  try {
    const tts = new MsEdgeTTS();
    await tts.setMetadata(
      typeof voice === "string" && voice ? voice : DEFAULT_VOICE,
      OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3,
    );
    const { audioStream } = tts.toStream(text);

    return new Response(Readable.toWeb(audioStream) as ReadableStream, {
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("TTS synthesis failed:", error);
    return new Response("Speech synthesis failed", { status: 502 });
  }
}
