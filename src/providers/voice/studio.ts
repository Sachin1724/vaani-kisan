import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";

// Vaani Studio (port 8788) speaks lines in a saved, cloned voice through its local service endpoint.
// The token is read here on the server and never sent to the browser.
const STUDIO_URL = process.env.VAANI_STUDIO_URL ?? "http://127.0.0.1:8788";
const CACHE_DIR = path.join(process.cwd(), ".cache", "voice");

export class StudioUnavailable extends Error {}

export type SavedVoice = { id: string; name: string; gender: string | null };

async function token(): Promise<string> {
  if (process.env.VAANI_STUDIO_TOKEN) return process.env.VAANI_STUDIO_TOKEN;
  try {
    return (await readFile(path.join(homedir(), ".vaani", "service_token"), "utf8")).trim();
  } catch {
    throw new StudioUnavailable("Start Vaani Studio once so it creates its service token.");
  }
}

async function studio(pathname: string, init: RequestInit = {}, timeoutMs = 10_000): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(`${STUDIO_URL}${pathname}`, {
      ...init,
      headers: { ...init.headers, authorization: `Bearer ${await token()}` },
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    if (err instanceof StudioUnavailable) throw err;
    throw new StudioUnavailable(`Vaani Studio is not reachable at ${STUDIO_URL}.`);
  }
  if (res.status === 403 || res.status === 404 && pathname.endsWith("/voices")) {
    throw new StudioUnavailable("Vaani Studio refused the call: restart it so it has the service endpoint.");
  }
  return res;
}

export async function listVoices(): Promise<SavedVoice[]> {
  const res = await studio("/api/service/voices");
  if (!res.ok) throw new StudioUnavailable(`Vaani Studio returned ${res.status}.`);
  return (await res.json()) as SavedVoice[];
}

// Voice service language ids: ISO codes, except Odia (and its dialects) which is "ory".
const studioLanguage = (language: string) => (language.startsWith("or") ? "ory" : language);

// cacheable: a fixed line with no record values. Lines with amounts or codes are made fresh every time,
// so no farmer's details are kept on disk.
export async function speak(text: string, voice: string, language: string, cacheable: boolean): Promise<Buffer> {
  const file = path.join(CACHE_DIR, voice, language, `${createHash("sha256").update(text).digest("hex").slice(0, 24)}.wav`);
  if (cacheable) {
    try {
      return await readFile(file);
    } catch {
      /* not made yet */
    }
  }
  // the first line also loads the model on the GPU, which can take a minute
  const res = await studio("/api/service/speak", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text, speaker: voice, language: studioLanguage(language) }),
  }, 120_000);
  if (!res.ok) {
    const e = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new StudioUnavailable(e?.error ?? `Vaani Studio returned ${res.status}.`);
  }
  const wav = Buffer.from(await res.arrayBuffer());
  if (cacheable) {
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, wav);
  }
  return wav;
}
