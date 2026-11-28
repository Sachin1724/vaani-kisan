// Every language a caller can use. Only Odia has hand-written text (src/data/languages/or.json); the
// rest are phrased by AI at run time from the English meaning and labelled unreviewed (ADR-010).
export const LANGUAGES = [
  { code: "or", displayName: "Odia (standard)", nativeName: "ଓଡ଼ିଆ", speech: "or-IN", locale: "or", script: "\u0B00-\u0B7F" },
  { code: "or-sambalpuri", displayName: "Sambalpuri (Kosli)", nativeName: "ସମ୍ବଲପୁରୀ", speech: "or-IN", locale: "or", script: "\u0B00-\u0B7F" },
  { code: "hi", displayName: "Hindi", nativeName: "हिन्दी", speech: "hi-IN", locale: "hi", script: "\u0900-\u097F" },
  { code: "bn", displayName: "Bengali", nativeName: "বাংলা", speech: "bn-IN", locale: "bn", script: "\u0980-\u09FF" },
  { code: "as", displayName: "Assamese", nativeName: "অসমীয়া", speech: "as-IN", locale: "as", script: "\u0980-\u09FF" },
  { code: "te", displayName: "Telugu", nativeName: "తెలుగు", speech: "te-IN", locale: "te", script: "\u0C00-\u0C7F" },
  { code: "ta", displayName: "Tamil", nativeName: "தமிழ்", speech: "ta-IN", locale: "ta", script: "\u0B80-\u0BFF" },
  { code: "kn", displayName: "Kannada", nativeName: "ಕನ್ನಡ", speech: "kn-IN", locale: "kn", script: "\u0C80-\u0CFF" },
  { code: "ml", displayName: "Malayalam", nativeName: "മലയാളം", speech: "ml-IN", locale: "ml", script: "\u0D00-\u0D7F" },
  { code: "mr", displayName: "Marathi", nativeName: "मराठी", speech: "mr-IN", locale: "mr", script: "\u0900-\u097F" },
  { code: "gu", displayName: "Gujarati", nativeName: "ગુજરાતી", speech: "gu-IN", locale: "gu", script: "\u0A80-\u0AFF" },
  { code: "pa", displayName: "Punjabi", nativeName: "ਪੰਜਾਬੀ", speech: "pa-IN", locale: "pa", script: "\u0A00-\u0A7F" },
  { code: "ur", displayName: "Urdu", nativeName: "اردو", speech: "ur-IN", locale: "ur", script: "\u0600-\u06FF" },
  { code: "en", displayName: "English (India)", nativeName: "English", speech: "en-IN", locale: "en-IN", script: "A-Za-z" },
] as const;

// Text written in the call language's own script, e.g. Odia letters on an Odia call.
export const inScript = (text: string, language: LanguageInfo["code"]) => new RegExp(`[${LANGUAGE_BY_CODE[language].script}]`).test(text);

// The language a text is written in, from its script alone (no AI). Scripts shared by two
// languages give the first listed: Devanagari is Hindi (not Marathi), Bengali script is Bengali.
export function scriptLanguage(text: string): LanguageInfo["code"] | null {
  const hit = LANGUAGES.find((l) => l.code !== "or-sambalpuri" && l.code !== "en" && new RegExp(`[${l.script}]`).test(text));
  return hit?.code ?? null;
}

export type LanguageInfo = (typeof LANGUAGES)[number];
export const LANGUAGE_BY_CODE = Object.fromEntries(LANGUAGES.map((l) => [l.code, l])) as Record<LanguageInfo["code"], LanguageInfo>;
