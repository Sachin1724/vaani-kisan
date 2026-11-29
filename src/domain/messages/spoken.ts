import { z } from "zod";
import { LANGUAGE_PACKS, fill, type AiPhrasing } from "@/domain/messages/catalogue";
import type { LanguageCode, Utterance } from "@/types";

// What the voice model is given: the same line as on screen, but with every number written as
// words. Speech models read "₹୨,୦୦୦" or "୪ ୭ ୨ ୯" badly; they read "ଦୁଇ ହଜାର ଟଙ୍କା" well.

export const numberKitSchema = z.object({
  cardinals: z.array(z.string().min(1).max(40).regex(/^[^\d{}]+$/)).length(100), // words for 0..99
  hundred: z.string().min(1).max(30),
  thousand: z.string().min(1).max(30),
  rupees: z.string().min(1).max(30),
  months: z.array(z.string().min(1).max(30)).length(12),
});
export type NumberKit = z.infer<typeof numberKitSchema>;

// ponytail: Indian numbers up to 99,999 by plain composition ("two thousand five hundred"); larger
// values (never in this data) are read digit by digit. Languages that fuse number words
// (Tamil "இரண்டாயிரம்") hear a split form, which is understood but not idiomatic.
export function numberWords(n: number, kit: NumberKit): string {
  if (!Number.isInteger(n) || n < 0) return String(n);
  if (n >= 100_000) return digitWords(String(n), kit);
  if (n < 100) return kit.cardinals[n];
  const parts: string[] = [];
  const th = Math.floor(n / 1000), h = Math.floor((n % 1000) / 100), rest = n % 100;
  if (th) parts.push(`${kit.cardinals[th]} ${kit.thousand}`);
  if (h) parts.push(`${kit.cardinals[h]} ${kit.hundred}`);
  if (rest) parts.push(kit.cardinals[rest]);
  return parts.join(" ");
}

export const digitWords = (digits: string, kit: NumberKit) => digits.split("").map((d) => kit.cardinals[Number(d)]).join(" ");

function spokenParams(language: LanguageCode, params: Record<string, string> = {}, kit: NumberKit, schemes: { national: string; state: string }) {
  const out = { ...params };
  if (params.schemeId === "national" || params.schemeId === "state") out.scheme = schemes[params.schemeId];
  if (params.digits) out.digits = digitWords(params.digits, kit);
  if (params.bank) out.bank = digitWords(params.bank, kit);
  if (params.amount) out.amount = `${numberWords(Number(params.amount), kit)} ${kit.rupees}`;
  if (params.date) {
    const [y, m, d] = params.date.split("-").map(Number);
    out.date = `${kit.cardinals[d]} ${kit.months[m - 1]} ${numberWords(y, kit)}`;
  }
  return out;
}

// null when the line has no text in this language (nothing to speak).
export function spokenText(utt: Utterance, language: LanguageCode, kit: NumberKit, ai?: AiPhrasing | null): string | null {
  if (utt.freeText) return utt.freeText;
  const msg = LANGUAGE_PACKS[language].messages[utt.messageId];
  const template = msg.text ?? ai?.messages[utt.messageId] ?? null;
  if (!template) return null;
  const schemes = msg.text !== null || !ai ? LANGUAGE_PACKS[language].schemes : ai.schemes;
  return fill(template.replace(/₹\s*(?=\{amount\})/g, ""), spokenParams(language, utt.params, kit, schemes))
    .replace(/[0-9୦-୯]/g, (d) => ` ${kit.cardinals[/[0-9]/.test(d) ? Number(d) : d.charCodeAt(0) - 0x0b66]} `) // "ହଁ ପାଇଁ ୧" in M12
    .replace(/(\S)-(\S)/g, "$1 $2") // "ପିଏମ୍-କିଷାନ", "ଇ-କେୱାଇସି": read as words, not "minus"
    .replace(/\s{2,}/g, " ")
    .trim();
}
