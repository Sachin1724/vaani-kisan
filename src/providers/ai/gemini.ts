// Server-side Gemini client (ADR-005: the key stays on the server). Only structured JSON output is
// used, so every answer is checked against a schema before the app acts on it.
export class AiUnavailable extends Error {
  constructor(message: string, readonly status?: number) { super(message); }
}

// fast: classifying one caller turn, mid-call (a lite model answers in 1-4 s).
// model: wording all 19 lines of a language, once, then cached; quality matters more than speed.
export const aiConfig = () => ({
  enabled: Boolean(process.env.GEMINI_API_KEY),
  model: process.env.GEMINI_MODEL ?? "gemini-3.5-flash",
  fast: process.env.GEMINI_MODEL_FAST ?? "gemini-3.1-flash-lite",
});

export async function geminiJson(prompt: string, responseSchema: object, opts: { fast?: boolean; timeoutMs?: number } = {}): Promise<unknown> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new AiUnavailable("AI replies are off: set GEMINI_API_KEY in .env.local.");
  const timeoutMs = opts.timeoutMs ?? 20_000;
  const model = opts.fast ? aiConfig().fast : aiConfig().model;
  let res: Response;
  try {
    res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json", responseSchema, temperature: 0.3 },
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    throw new AiUnavailable(`Gemini (${model}) did not answer in time.`);
  }
  if (!res.ok) throw new AiUnavailable(`Gemini returned ${res.status}.`); // body may echo the request; not passed on
  const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("");
  if (!text) throw new AiUnavailable("Gemini gave no answer.");
  try {
    return JSON.parse(text);
  } catch {
    throw new AiUnavailable("Gemini's answer was not valid JSON.");
  }
}

// Plain-text answer grounded in Google Search, for open questions outside the Kisan payment flow.
export async function geminiSearchAnswer(prompt: string, search = true, timeoutMs = 20_000): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new AiUnavailable("AI replies are off: set GEMINI_API_KEY in .env.local.");
  const model = aiConfig().fast;
  let res: Response;
  try {
    res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        ...(search ? { tools: [{ google_search: {} }] } : {}),
        generationConfig: { temperature: 0.3 },
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    throw new AiUnavailable(`Gemini (${model}) did not answer in time.`);
  }
  if (!res.ok) throw new AiUnavailable(`Gemini returned ${res.status}.`, res.status);
  const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("").trim();
  if (!text) throw new AiUnavailable("Gemini gave no answer.");
  return text;
}
