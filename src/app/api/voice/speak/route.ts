import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, readJson } from "@/lib/api";
import { speak, StudioUnavailable } from "@/providers/voice/studio";
import { LANGUAGES } from "@/data/languages/registry";
import type { LanguageCode } from "@/types";

const body = z.object({
  text: z.string().min(1).max(600),
  voice: z.string().regex(/^[\w-]{1,64}$/),
  language: z.enum(LANGUAGES.map((l) => l.code) as [LanguageCode, ...LanguageCode[]]),
  cacheable: z.boolean(),
});

// POST /api/voice/speak: one of Vaani's lines, spoken in a saved Studio voice (audio/wav).
export async function POST(req: Request) {
  const input = await readJson(req, body, 4096);
  if (input instanceof NextResponse) return input;
  try {
    const wav = await speak(input.text, input.voice, input.language, input.cacheable);
    return new Response(new Uint8Array(wav), { headers: { "content-type": "audio/wav", "cache-control": "no-store" } });
  } catch (err) {
    return apiError("AUDIO_ASSET_MISSING", err instanceof StudioUnavailable ? err.message : "Speech failed.", 503);
  }
}
