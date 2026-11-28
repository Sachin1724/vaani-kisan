import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { AiUnavailable, geminiJson } from "@/providers/ai/gemini";
import { LANGUAGE_BY_CODE } from "@/data/languages/registry";
import { LANGUAGE_PACKS, MESSAGE_IDS, validTemplate, type AiPhrasing } from "@/domain/messages/catalogue";
import type { LanguageCode } from "@/types";

// Phrasings are per language, not per farmer (no record values go in), so one call serves everyone.
const cache = ((globalThis as unknown as { __vaaniPhrasing?: Map<string, AiPhrasing> }).__vaaniPhrasing ??= new Map());

// GET /api/ai/phrase?language=hi: Vaani's 19 fixed messages, worded naturally in that language.
export async function GET(req: Request) {
  const language = new URL(req.url).searchParams.get("language") as LanguageCode | null;
  if (!language || !(language in LANGUAGE_BY_CODE)) return apiError("LANGUAGE_NOT_SUPPORTED", "Unknown language.", 400);
  const hit = cache.get(language);
  if (hit) return NextResponse.json(hit);

  const info = LANGUAGE_BY_CODE[language];
  const odia = LANGUAGE_PACKS.or.messages;
  const lines = MESSAGE_IDS.map((id) => `${id}: ${odia[id].english}`).join("\n");
  const prompt = `Write the spoken lines for "Vaani", a phone helpline that tells farmers whether their PM-KISAN (national) or CM-KISAN (state) payment arrived.
Target language: ${info.displayName} (${info.nativeName})${language === "or-sambalpuri" ? ", the Sambalpuri/Kosli spoken in western Odisha, in Odia script, not standard Odia" : ""}.

How it must sound: like a kind person from the farmer's own village on the phone. Short sentences, everyday spoken words, no officialese, no English unless villagers really say it (bank, eKYC, Aadhaar are fine). Respectful address.

Rules:
- Keep each line's meaning exactly. Do not add facts, promises, numbers or advice.
- Keep every {placeholder} exactly as written, in Latin letters ({scheme}, {amount}, {date}, {bank}, {digits}). Grammar may move them, never translate or drop them.
- Keep the [[ ... ]] brackets around the part with {bank}.
- Keep "1" and "2" in M12 as digits.
- Also give the two scheme names as farmers would say them in this language, in its script.

English lines:
${lines}`;

  try {
    const raw = (await geminiJson(prompt, {
      type: "OBJECT",
      properties: {
        schemeNational: { type: "STRING" },
        schemeState: { type: "STRING" },
        ...Object.fromEntries(MESSAGE_IDS.map((id) => [id, { type: "STRING" }])),
      },
      required: ["schemeNational", "schemeState", ...MESSAGE_IDS],
    }, { timeoutMs: 120_000 })) as Record<string, unknown>;

    const messages: AiPhrasing["messages"] = {};
    for (const id of MESSAGE_IDS) if (validTemplate(odia[id].english, raw[id])) messages[id] = raw[id] as string;
    const name = (v: unknown, fallback: string) => (typeof v === "string" && v.trim() && v.length < 40 && !/[{}\d]/.test(v) ? v.trim() : fallback);
    const phrasing: AiPhrasing = { messages, schemes: { national: name(raw.schemeNational, "PM-KISAN"), state: name(raw.schemeState, "CM-KISAN") } };
    cache.set(language, phrasing);
    return NextResponse.json(phrasing);
  } catch (err) {
    const message = err instanceof AiUnavailable ? err.message : "AI is unavailable.";
    return apiError("SPEECH_PROVIDER_UNAVAILABLE", message, 503);
  }
}
