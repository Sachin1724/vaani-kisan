import { z } from "zod";
import orPack from "@/data/languages/or.json";
import sambalpuriPack from "@/data/languages/or-sambalpuri.json";
import hindiPack from "@/data/languages/hi.json";
import englishPack from "@/data/languages/en.json";
import audioManifest from "@/data/audio-manifest.json";
import { LANGUAGES, LANGUAGE_BY_CODE } from "@/data/languages/registry";
import type { LanguageCode, LanguagePack, MessageId, ReviewStatus, Utterance } from "@/types";

export const MESSAGE_IDS = [
  "M01", "M02", "M03", "M04", "M05", "M06", "M07", "M08", "M09", "M10",
  "M11", "M12", "M13", "M14", "M15", "M16", "M17", "M18", "M19",
] as const satisfies readonly MessageId[];

const packMessage = z.object({ text: z.string().min(1).nullable(), english: z.string().min(1), audio: z.string().optional() });
const packSchema = z.object({
  code: z.string(),
  displayName: z.string(),
  nativeName: z.string(),
  script: z.string(),
  voiceVariant: z.string(),
  reviewStatus: z.enum(["draft", "reviewed", "approved"]),
  reviewer: z.string().nullable(),
  reviewDate: z.string().nullable(),
  wordedBy: z.enum(["team", "ai"]).optional(), // "ai": machine wording frozen into the pack, shown as such
  limitations: z.string(),
  schemes: z.object({ national: z.string(), state: z.string() }),
  // every pack must cover every message ID: a missing line is a build error, not a silent gap
  messages: z.object(Object.fromEntries(MESSAGE_IDS.map((id) => [id, packMessage])) as Record<MessageId, typeof packMessage>),
});

const odia = packSchema.parse(orPack) as LanguagePack;

// Languages without hand-written text: same meanings (the English lines), no native text. Their
// wording comes from AI phrasing at run time, never from another language's text.
function emptyPack(code: LanguageCode): LanguagePack {
  const info = LANGUAGE_BY_CODE[code];
  return {
    code,
    displayName: info.displayName,
    nativeName: info.nativeName,
    script: "",
    voiceVariant: "standard",
    reviewStatus: "draft",
    reviewer: null,
    reviewDate: null,
    limitations: "No hand-written text. With AI replies on, Gemini phrases each line from its English meaning; nobody has reviewed that wording.",
    schemes: { national: "PM-KISAN", state: "CM-KISAN" },
    messages: Object.fromEntries(MESSAGE_IDS.map((id) => [id, { text: null, english: odia.messages[id].english }])) as LanguagePack["messages"],
  };
}

export const LANGUAGE_PACKS = Object.fromEntries(LANGUAGES.map((l) => [l.code, emptyPack(l.code)])) as Record<LanguageCode, LanguagePack>;
LANGUAGE_PACKS.or = odia;
LANGUAGE_PACKS["or-sambalpuri"] = packSchema.parse(sambalpuriPack) as LanguagePack;
LANGUAGE_PACKS.hi = packSchema.parse(hindiPack) as LanguagePack;
LANGUAGE_PACKS.en = packSchema.parse(englishPack) as LanguagePack;

export const LANGUAGE_CODES = LANGUAGES.map((l) => l.code) as LanguageCode[];
export const hasWrittenText = (language: LanguageCode) => LANGUAGE_PACKS[language].messages.M01.text !== null;

// AI wording for one language: templates with the same {placeholders} as the English lines.
// Record values are filled in here, locally, so the AI never sees or changes an amount, date or code.
export type AiPhrasing = { messages: Partial<Record<MessageId, string>>; schemes: { national: string; state: string } };

const slots = (t: string) => [...t.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");

// An AI template is used only if it keeps exactly the placeholders of the English line (and the
// optional [[ ]] clause around the bank number), so it cannot drop or invent a record value.
export function validTemplate(english: string, candidate: unknown): candidate is string {
  if (typeof candidate !== "string" || !candidate.trim() || candidate.length > 600) return false;
  if (slots(english) !== slots(candidate)) return false;
  const optional = /\[\[[^\]]*\{bank\}[^\]]*\]\]/;
  if (optional.test(english) !== optional.test(candidate)) return false;
  // amounts and dates must come from placeholders, not be written by the model
  const digits = (t: string) => (t.replace(/\{\w+\}/g, "").match(/\d/g) ?? []).join("");
  return digits(candidate) === digits(english);
}

// Recordings that exist on disk: { "or": ["M01", ...] }. Only listed files are ever played.
const recorded = audioManifest as Partial<Record<LanguageCode, string[]>>;

export type RenderedMessage = {
  id: MessageId;
  language: LanguageCode;
  text: string | null; // null: no text in this language, shown as unavailable, never borrowed from another language
  english: string;
  audioPath: string | null; // null: VOICE UNAVAILABLE
  aiPhrased: boolean; // wording written by AI from the English meaning; unreviewed
  reviewStatus: ReviewStatus;
};

// "{name}" placeholders; "[[ ... ]]" is an optional clause dropped when any placeholder inside it is missing.
export function fill(template: string, params: Record<string, string> = {}): string {
  const withOptional = template.replace(/\[\[(.*?)\]\]/g, (_, inner: string) => {
    const names = [...inner.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
    return names.every((n) => params[n] !== undefined && params[n] !== "") ? inner : "";
  });
  return withOptional.replace(/\{(\w+)\}/g, (_, n: string) => {
    if (params[n] === undefined) throw new Error(`Missing value for {${n}}`);
    return params[n];
  });
}

const ODIA_DIGITS = "୦୧୨୩୪୫୬୭୮୯";
const toOdiaDigits = (s: string) => s.replace(/[0-9]/g, (d) => ODIA_DIGITS[Number(d)]);

// Language-specific values for the record fields a message needs.
function localParams(language: LanguageCode, params: Record<string, string> = {}, schemes = LANGUAGE_PACKS[language].schemes): Record<string, string> {
  const out = { ...params };
  if (params.schemeId === "national" || params.schemeId === "state") out.scheme = schemes[params.schemeId];
  if (LANGUAGE_BY_CODE[language].locale !== "or") {
    // other scripts: Indian grouping, and the locale's month names where the runtime has them
    const locale = LANGUAGE_BY_CODE[language].locale;
    if (params.digits) out.digits = params.digits.split("").join(" ");
    if (params.amount) out.amount = new Intl.NumberFormat("en-IN").format(Number(params.amount));
    if (params.date) out.date = formatDate(params.date, locale);
    return out;
  }
  if (params.digits) out.digits = params.digits.split("").map(toOdiaDigits).join(" ");
  if (params.amount) out.amount = toOdiaDigits(new Intl.NumberFormat("en-IN").format(Number(params.amount)));
  if (params.date) out.date = odiaDate(params.date);
  if (params.bank) out.bank = toOdiaDigits(params.bank);
  return out;
}

// Spelled out here: browsers ship no Odia month names for Intl and silently fall back to English.
const ODIA_MONTHS = ["ଜାନୁଆରୀ", "ଫେବୃଆରୀ", "ମାର୍ଚ୍ଚ", "ଏପ୍ରିଲ", "ମେ", "ଜୁନ", "ଜୁଲାଇ", "ଅଗଷ୍ଟ", "ସେପ୍ଟେମ୍ବର", "ଅକ୍ଟୋବର", "ନଭେମ୍ବର", "ଡିସେମ୍ବର"];
function odiaDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${toOdiaDigits(String(d))} ${ODIA_MONTHS[m - 1]} ${toOdiaDigits(String(y))}`;
}

function englishParams(params: Record<string, string> = {}): Record<string, string> {
  const out = { ...params };
  if (params.schemeId === "national") out.scheme = "PM-KISAN";
  if (params.schemeId === "state") out.scheme = "CM-KISAN";
  if (params.digits) out.digits = params.digits.split("").join("-");
  if (params.amount) out.amount = new Intl.NumberFormat("en-IN").format(Number(params.amount));
  if (params.date) out.date = formatDate(params.date, "en-IN");
  return out;
}

function formatDate(iso: string, locale: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(d);
}

export function renderMessage(utt: Utterance, language: LanguageCode, ai?: AiPhrasing | null): RenderedMessage {
  const pack = LANGUAGE_PACKS[language];
  if (utt.freeText) {
    return { id: utt.messageId, language, text: utt.freeText, aiPhrased: true, english: "Open answer from the internet (AI, unreviewed)", audioPath: null, reviewStatus: pack.reviewStatus };
  }
  const msg = pack.messages[utt.messageId];
  const aiText = msg.text === null ? ai?.messages[utt.messageId] ?? null : null;
  const hasAudio = Boolean(recorded[language]?.includes(utt.messageId)) && !utt.params?.amount && !utt.params?.digits;
  return {
    id: utt.messageId,
    language,
    text: msg.text !== null
      ? fill(msg.text, localParams(language, utt.params))
      : aiText ? fill(aiText, localParams(language, utt.params, ai!.schemes)) : null,
    aiPhrased: Boolean(aiText) || (msg.text !== null && pack.wordedBy === "ai"),
    english: fill(msg.english, englishParams(utt.params)),
    // recordings are fixed sentences; a line with record values (amount, date, code) can't be a fixed clip
    audioPath: hasAudio ? `/audio/${language}/${utt.messageId}.wav` : null,
    reviewStatus: pack.reviewStatus,
  };
}
