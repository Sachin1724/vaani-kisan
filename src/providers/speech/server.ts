import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { SpeechProviderUnavailable, type SpeechToTextProvider } from "./types";

// Server-side speech recognition (ADR-005: tokens and credentials never reach the browser).
// "vaani" (default): Vaani's own recognisers on this machine (python -m vaani.local_ai_server):
// IndicConformer for Odia, Indian-accent Whisper-small for other languages. Audio never leaves
// the machine. "demo": no live recognition; the UI uses the transcript box and keypad.
const LOCAL_AI_URL = process.env.VAANI_LOCAL_AI_URL ?? "http://127.0.0.1:8793";

async function token(): Promise<string> {
  if (process.env.VAANI_STUDIO_TOKEN) return process.env.VAANI_STUDIO_TOKEN;
  try {
    return (await readFile(path.join(homedir(), ".vaani", "service_token"), "utf8")).trim();
  } catch {
    throw new SpeechProviderUnavailable("Start Vaani's speech service once so it creates its token.");
  }
}

const vaani: SpeechToTextProvider = {
  name: "vaani",
  async transcribe({ audio, preferredLanguage }) {
    let res: Response;
    try {
      res = await fetch(`${LOCAL_AI_URL}/transcribe?language=${encodeURIComponent(preferredLanguage ?? "or")}`, {
        method: "POST",
        headers: { authorization: `Bearer ${await token()}`, "content-type": "audio/wav" },
        body: Buffer.from(await audio.arrayBuffer()),
        signal: AbortSignal.timeout(60_000), // the first call loads the model
      });
    } catch (err) {
      if (err instanceof SpeechProviderUnavailable) throw err;
      throw new SpeechProviderUnavailable("Vaani's speech service is not running: start it with python -m vaani.local_ai_server.");
    }
    const body = (await res.json().catch(() => null)) as { text?: string; provider?: string; error?: string } | null;
    if (!res.ok || !body || typeof body.text !== "string") throw new SpeechProviderUnavailable(body?.error ?? `Speech service returned ${res.status}.`);
    return { transcript: body.text, language: preferredLanguage, confidence: null, provider: body.provider ?? "vaani" };
  },
};

const demo: SpeechToTextProvider = {
  name: "demo",
  async transcribe() {
    throw new SpeechProviderUnavailable("Live speech is off. Use the demo transcript or the keypad.");
  },
};

export function getServerSpeechProvider(): SpeechToTextProvider {
  return (process.env.SPEECH_PROVIDER ?? "vaani") === "demo" ? demo : vaani;
}
