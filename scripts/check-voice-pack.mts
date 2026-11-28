// Checks that every line a demo call can say has a bundled clip and the app's server serves it.
//   npx tsx scripts/check-voice-pack.mts http://localhost:3000
import { createHash } from "node:crypto";
import kitJson from "../src/data/languages/numbers.or.json";
import { numberKitSchema, spokenText } from "../src/domain/messages/spoken";
import type { Utterance } from "../src/types";

const base = process.argv[2] ?? "http://localhost:3000";
const kit = numberKitSchema.parse(kitJson);
const manifest = (await (await fetch(`${base}/voice/manifest.json`)).json()) as { voices: { id: string; languages: Record<string, string[]> }[] };
const voice = manifest.voices[0];
const call: Utterance[] = [
  { messageId: "M01" }, { messageId: "M02" }, { messageId: "M03", params: { digits: "4729" } },
  { messageId: "M05", params: { schemeId: "national" } },
  { messageId: "M04", params: { schemeId: "state", amount: "2000", date: "2026-10-14", bank: "1234" } },
  { messageId: "M10" }, { messageId: "M18" }, { messageId: "M14" },
];
let missing = 0;
for (const u of call) {
  const hash = createHash("sha256").update(spokenText(u, "or", kit)!).digest("hex").slice(0, 24);
  const listed = voice.languages.or.includes(hash);
  const r = await fetch(`${base}/voice/${voice.id}/or/${hash}.wav`);
  if (!listed || !r.ok) missing++;
  console.log(`${u.messageId}  listed ${listed}  served ${r.status} ${r.headers.get("content-type")}`);
}
console.log(missing ? `${missing} missing` : `all ${call.length} lines of Demo Farmer A's call have clips`);
process.exitCode = missing ? 1 : 0;
