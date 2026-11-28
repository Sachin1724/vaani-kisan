import type { Intent, LanguageCode } from "@/types";

// Deterministic keyword matching (docs/VOICE_AND_LANGUAGE.md): accents and dialects vary in grammar
// far more than in these key words, and languages are often mixed in one sentence. Words are listed
// per language in its own script and romanised. Only what this misses is sent to cloud AI (ADR-010).
const VOCAB: Record<Exclude<Intent, "OUT_OF_SCOPE" | "UNKNOWN">, string[]> = {
  // money or the scheme must be named; "asila/aaya" (came) alone is not enough
  CHECK_PAYMENT_STATUS: [
    // romanised and English
    "kisan", "kishan", "kisaan", "tanka", "taka", "paisa", "paise", "kisti", "kist", "kisht", "rupaye", "rupees",
    "payment", "money", "instalment", "installment", "pm-kisan", "cm-kisan",
    "କିଷାନ", "କିସାନ", "ଟଙ୍କା", "ପଇସା", "କିସ୍ତି", // Odia
    "किसान", "पैसा", "पैसे", "किस्त", "किश्त", "रुपये", "पेमेंट", "हप्ता", // Hindi, Marathi
    "কিষাণ", "কিষান", "কৃষক", "টাকা", "টকা", "কিস্তি", // Bengali, Assamese
    "கிசான்", "பணம்", "தவணை", // Tamil
    "కిసాన్", "డబ్బు", "డబ్బులు", "వాయిదా", // Telugu
    "ಕಿಸಾನ್", "ಹಣ", "ಕಂತು", // Kannada
    "കിസാൻ", "പണം", "ഗഡു", // Malayalam
    "કિસાન", "પૈસા", "હપ્તો", // Gujarati
    "ਕਿਸਾਨ", "ਪੈਸੇ", "ਕਿਸ਼ਤ", // Punjabi
    "کسان", "پیسے", "قسط", // Urdu
  ],
  YES: [
    "haan", "han", "ha", "hau", "ho", "hoo", "ji", "yes", "yeah", "thik", "theek", "sahi",
    "ହଁ", "ହଉ", "ଠିକ", "ଠିକ୍", "हाँ", "हां", "जी", "हो", "সঠিক", "হ্যাঁ", "হাঁ", "হয়", "ஆமாம்", "ஆம்",
    "అవును", "ಹೌದು", "അതെ", "હા", "ਹਾਂ", "ہاں", "جی",
  ],
  NO: [
    "na", "naa", "nahi", "nahin", "nai", "no", "nope", "galat",
    "ନା", "ନାହିଁ", "नहीं", "ना", "नको", "না", "নহয়", "இல்லை", "வேண்டாம்", "కాదు", "వద్దు", "ಇಲ್ಲ", "ಬೇಡ",
    "ഇല്ല", "വേണ്ട", "ના", "નહીં", "ਨਹੀਂ", "نہیں",
  ],
  REPEAT: ["puni", "again", "repeat", "dohrao", "phir", "dobara", "ପୁଣି", "फिर", "दोबारा", "আবার", "மீண்டும்", "మళ్ళీ", "ಮತ್ತೆ", "വീണ്ടും", "ફરી", "ਦੁਬਾਰਾ", "دوبارہ"],
  CHANGE_LANGUAGE: ["bhasa", "bhasha", "language", "ଭାଷା", "भाषा", "ভাষা", "மொழி", "భాష", "ಭಾಷೆ", "ഭാഷ", "ભાષા", "ਭਾਸ਼ਾ", "زبان"],
};

// Saying a language's name asks for that language ("Hindi mein boliye", "ସମ୍ବଲପୁରୀରେ କୁହ").
const LANGUAGE_NAMES: [LanguageCode, string[]][] = [
  ["or-sambalpuri", ["sambalpuri", "kosli", "ସମ୍ବଲପୁରୀ", "ସମ୍ବଲପୁରୀରେ"]],
  ["or", ["odia", "oriya", "ଓଡ଼ିଆ", "ଓଡ଼ିଆରେ"]],
  ["hi", ["hindi", "हिंदी", "हिन्दी"]],
  ["bn", ["bangla", "bengali", "বাংলা"]],
  ["as", ["assamese", "asamiya", "অসমীয়া"]],
  ["te", ["telugu", "తెలుగు"]],
  ["ta", ["tamil", "தமிழ்"]],
  ["kn", ["kannada", "ಕನ್ನಡ"]],
  ["ml", ["malayalam", "മലയാളം"]],
  ["mr", ["marathi", "मराठी"]],
  ["gu", ["gujarati", "ગુજરાતી"]],
  ["pa", ["punjabi", "ਪੰਜਾਬੀ"]],
  ["ur", ["urdu", "اردو"]],
  ["en", ["english", "angrezi", "अंग्रेजी", "ଇଂରାଜୀ"]],
];

export function normaliseText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[।॥,.!?;:"'()[\]{}؟]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export type ParsedIntent = { intent: Intent; normalisedText: string; language?: LanguageCode };

export function parseIntent(input: string): ParsedIntent {
  const normalisedText = normaliseText(input);
  if (!normalisedText) return { intent: "UNKNOWN", normalisedText };
  const words = new Set(normalisedText.split(" "));
  const has = (list: string[]) => list.some((w) => words.has(w));
  // order matters: a payment question can contain "na" ("...asila na?"), so it wins over NO
  if (has(VOCAB.CHECK_PAYMENT_STATUS)) return { intent: "CHECK_PAYMENT_STATUS", normalisedText };
  const named = LANGUAGE_NAMES.find(([, names]) => has(names))?.[0];
  if (named || has(VOCAB.CHANGE_LANGUAGE)) return { intent: "CHANGE_LANGUAGE", normalisedText, language: named };
  if (has(VOCAB.REPEAT)) return { intent: "REPEAT", normalisedText };
  const yes = has(VOCAB.YES);
  const no = has(VOCAB.NO);
  if (yes && !no) return { intent: "YES", normalisedText };
  if (no && !yes) return { intent: "NO", normalisedText };
  if (yes && no) return { intent: "UNKNOWN", normalisedText }; // "haan... na" is not an answer: ask again
  return { intent: "OUT_OF_SCOPE", normalisedText };
}
