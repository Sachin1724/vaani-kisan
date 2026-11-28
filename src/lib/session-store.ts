import { createSession, reduce, type MachineDeps, type MachineEvent, type Session } from "@/domain/conversation/machine";
import { createPaymentLookup } from "@/domain/payments/paymentService";
import { renderMessage } from "@/domain/messages/catalogue";
import { DEMO_FARMERS, jsonFarmerRepository, UNREGISTERED_PHONE } from "@/repositories/farmer-repository";
import type { LanguageCode, Utterance } from "@/types";

// In-memory demo sessions for the API routes. Synthetic data only; nothing is persisted, and the
// process restart clears everything (docs/DATA_MODEL.md §6).
const store = globalThis as unknown as { __vaaniSessions?: Map<string, Session> };
const sessions = (store.__vaaniSessions ??= new Map<string, Session>());
const MAX_SESSIONS = 200;

export const serverDeps: MachineDeps = {
  repo: jsonFarmerRepository,
  payments: createPaymentLookup(),
  confidenceThreshold: Number(process.env.SPEECH_CONFIDENCE_THRESHOLD ?? 0.6),
};

export function phoneForFarmerId(farmerId: string): string | null {
  if (farmerId === "unregistered") return UNREGISTERED_PHONE;
  return DEMO_FARMERS.find((f) => f.id === farmerId)?.demoPhone ?? null;
}

export function openSession(phone: string, language: LanguageCode) {
  if (sessions.size >= MAX_SESSIONS) sessions.delete(sessions.keys().next().value!);
  const id = `session-demo-${crypto.randomUUID().slice(0, 8)}`;
  let session = createSession(phone, language, id);
  const said: Utterance[] = [];
  for (const event of [{ type: "START_CALL" }, { type: "CONNECTED" }] as MachineEvent[]) {
    const step = reduce(session, event, serverDeps);
    session = step.session;
    said.push(...step.say);
  }
  sessions.set(id, session);
  return { session, said };
}

export const getSession = (id: string) => sessions.get(id);

export function dispatch(id: string, event: MachineEvent) {
  const current = sessions.get(id)!;
  const step = reduce(current, event, serverDeps);
  sessions.set(id, step.session);
  return step;
}

export const rendered = (said: Utterance[], language: LanguageCode) =>
  said.map((u) => {
    const m = renderMessage(u, language);
    return { id: m.id, text: m.text, english: m.english, audio: m.audioPath };
  });
