// Turns a spoken or typed code into digits. Words that could mean something else are refused, not
// guessed: plain "na" is "no" as often as it is "nine", so only "naa"/"nau"/"ନଅ" count as 9.
const WORDS: Record<string, string> = {
  // Odia (script and romanised)
  "ଶୂନ": "0", "ଶୂନ୍ୟ": "0", shunya: "0", sunya: "0",
  "ଏକ": "1", eka: "1",
  "ଦୁଇ": "2", dui: "2",
  "ତିନି": "3", tini: "3",
  "ଚାରି": "4", chari: "4", char: "4",
  "ପାଞ୍ଚ": "5", pancha: "5", panch: "5", paanch: "5",
  "ଛଅ": "6", chha: "6", chhe: "6", chhah: "6",
  "ସାତ": "7", sata: "7", saat: "7", sat: "7",
  "ଆଠ": "8", atha: "8", aath: "8", aat: "8",
  "ନଅ": "9", naa: "9", nau: "9", nao: "9",
  // Hindi (Devanagari and romanised)
  "शून्य": "0", "एक": "1", "दो": "2", "तीन": "3", "चार": "4", "पाँच": "5", "पांच": "5", "छह": "6", "छः": "6",
  "सात": "7", "आठ": "8", "नौ": "9",
  sifar: "0", ek: "1", do: "2", teen: "3",
  // English
  zero: "0", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9",
};

const ODIA_NUMERALS = "୦୧୨୩୪୫୬୭୮୯";
const DEVANAGARI_NUMERALS = "०१२३४५६७८९";

export type DigitResult = { ok: true; digits: string } | { ok: false; reason: "AMBIGUOUS" | "WRONG_LENGTH" | "NO_DIGITS" };

export function normaliseDigits(input: string, expectedLength = 4): DigitResult {
  const text = input
    .toLowerCase()
    .replace(/[୦-୯]/g, (c) => String(ODIA_NUMERALS.indexOf(c)))
    .replace(/[०-९]/g, (c) => String(DEVANAGARI_NUMERALS.indexOf(c)))
    .replace(/[।,.\-–]/g, " ");
  let digits = "";
  for (const token of text.split(/\s+/).filter(Boolean)) {
    if (/^\d+$/.test(token)) digits += token;
    else if (WORDS[token] !== undefined) digits += WORDS[token];
    else if (token === "na" || token === "o" || token === "oh") return { ok: false, reason: "AMBIGUOUS" };
    // other words ("mo code holo", "is") are filler and are skipped
  }
  if (!digits) return { ok: false, reason: "NO_DIGITS" };
  if (digits.length !== expectedLength) return { ok: false, reason: "WRONG_LENGTH" };
  return { ok: true, digits };
}
