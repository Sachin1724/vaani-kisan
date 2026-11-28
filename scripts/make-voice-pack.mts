// Builds public/voice/: one WAV for every line the demo can say in a language, in one saved voice, so the
// public app speaks without Vaani Studio. Run on a machine where the Studio is running:
//   npx tsx scripts/make-voice-pack.mts sachin "Sachin" [or|hi|en]
// Files are named by a hash of the spoken text, the same key the app looks up at run time.
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import orKit from "../src/data/languages/numbers.or.json";
import hiKit from "../src/data/languages/numbers.hi.json";
import enKit from "../src/data/languages/numbers.en.json";
import { MESSAGE_IDS } from "../src/domain/messages/catalogue";
import { numberKitSchema, spokenText } from "../src/domain/messages/spoken";
import { resultUtterance, createPaymentLookup } from "../src/domain/payments/paymentService";
import { DEMO_FARMERS } from "../src/repositories/farmer-repository";
import type { Utterance } from "../src/types";

const [voice = "sachin", name = "Sachin", lang = "or"] = process.argv.slice(2);
const language = lang as "or" | "hi" | "en";
const studio = process.env.VAANI_STUDIO_URL ?? "http://127.0.0.1:8788";
const kit = numberKitSchema.parse({ or: orKit, hi: hiKit, en: enKit }[language]);
const out = path.join("public", "voice", voice, language);

// Every utterance the demo data can produce: fixed lines, each status line per scheme, each demo
// farmer's code read back, and each paid result.
const utterances: Utterance[] = [];
for (const id of MESSAGE_IDS) if (!["M03", "M04", "M05", "M06", "M07", "M08"].includes(id)) utterances.push({ messageId: id });
for (const id of ["M05", "M06", "M07", "M08"] as const) for (const schemeId of ["national", "state"]) utterances.push({ messageId: id, params: { schemeId } });
const lookup = createPaymentLookup();
for (const f of DEMO_FARMERS) {
  utterances.push({ messageId: "M03", params: { digits: f.demoOtp } });
  const r = lookup.lookup(f);
  for (const res of [r.national, r.state]) if (res && res.messageId === "M04") utterances.push(resultUtterance(res));
}

const token = (await readFile(path.join(homedir(), ".vaani", "service_token"), "utf8")).trim();
await mkdir(out, { recursive: true });
const hashes: string[] = [];
for (const utt of utterances) {
  const text = spokenText(utt, language, kit);
  if (!text) continue;
  const hash = createHash("sha256").update(text).digest("hex").slice(0, 24);
  const res = await fetch(`${studio}/api/service/speak`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({
      text,
      speaker: voice,
      language: language === "or" ? "ory" : language,
      speed: 1.06,
      mood: "happy",
    }),
  });
  if (!res.ok) throw new Error(`${utt.messageId}: Studio returned ${res.status}`);
  await writeFile(path.join(out, `${hash}.wav`), Buffer.from(await res.arrayBuffer()));
  hashes.push(hash);
  console.log(`${utt.messageId.padEnd(4)} ${res.headers.get("x-audio-seconds")}s  ${text.slice(0, 60)}`);
}

const manifestPath = path.join("public", "voice", "manifest.json");
const manifest = JSON.parse(await readFile(manifestPath, "utf8").catch(() => '{"voices":[]}')) as { voices: { id: string; name: string; languages: Record<string, string[]> }[] };
const entry = manifest.voices.find((v) => v.id === voice) ?? (manifest.voices.push({ id: voice, name, languages: {} }), manifest.voices.at(-1)!);
entry.name = name;
entry.languages[language] = hashes;
await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
console.log(`${hashes.length} lines in ${out}`);
