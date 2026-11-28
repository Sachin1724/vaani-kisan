import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { AiUnavailable, geminiJson } from "@/providers/ai/gemini";
import { LANGUAGE_BY_CODE } from "@/data/languages/registry";
import { numberKitSchema, type NumberKit } from "@/domain/messages/spoken";
import odiaKit from "@/data/languages/numbers.or.json";
import type { LanguageCode } from "@/types";

const cache = ((globalThis as unknown as { __vaaniNumbers?: Map<string, NumberKit> }).__vaaniNumbers ??= new Map());

// GET /api/ai/numbers?language=hi: number words for the voice (0-99, hundred, thousand, rupees, months).
// Odia comes from a saved file, so Odia works offline; other languages are asked of Gemini once.
export async function GET(req: Request) {
  const language = new URL(req.url).searchParams.get("language") as LanguageCode | null;
  if (!language || !(language in LANGUAGE_BY_CODE)) return apiError("LANGUAGE_NOT_SUPPORTED", "Unknown language.", 400);
  if (language.startsWith("or")) return NextResponse.json(numberKitSchema.parse(odiaKit));
  const hit = cache.get(language);
  if (hit) return NextResponse.json(hit);

  const info = LANGUAGE_BY_CODE[language];
  const prompt = `Give the number words a person speaks in ${info.displayName} (${info.nativeName}), in its own script, as said aloud on the phone.
- cardinals: exactly 100 strings, the words for 0, 1, 2, ... 99 in order (no digits).
- hundred, thousand: the words used in "five hundred", "two thousand".
- rupees: the word said after an amount of money.
- months: the 12 month names, January to December, as commonly spoken.`;
  try {
    const raw = await geminiJson(prompt, {
      type: "OBJECT",
      properties: {
        cardinals: { type: "ARRAY", items: { type: "STRING" } },
        hundred: { type: "STRING" },
        thousand: { type: "STRING" },
        rupees: { type: "STRING" },
        months: { type: "ARRAY", items: { type: "STRING" } },
      },
      required: ["cardinals", "hundred", "thousand", "rupees", "months"],
    }, { timeoutMs: 90_000 });
    const kit = numberKitSchema.safeParse(raw);
    if (!kit.success) return apiError("SPEECH_PROVIDER_UNAVAILABLE", "AI number words did not have the expected shape.", 502);
    cache.set(language, kit.data);
    return NextResponse.json(kit.data);
  } catch (err) {
    return apiError("SPEECH_PROVIDER_UNAVAILABLE", err instanceof AiUnavailable ? err.message : "AI is unavailable.", 503);
  }
}
