"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createSession, reduce, type MachineDeps, type MachineEvent, type Session } from "@/domain/conversation/machine";
import { createPaymentLookup } from "@/domain/payments/paymentService";
import { MESSAGE_IDS, hasWrittenText, renderMessage, type AiPhrasing } from "@/domain/messages/catalogue";
import { scriptLanguage } from "@/data/languages/registry";
import { parseIntent } from "@/domain/intents/intentParser";
import type { SavedVoice } from "@/providers/voice/studio";
import { spokenText, type NumberKit } from "@/domain/messages/spoken";
import { DEMO_FARMERS, jsonFarmerRepository } from "@/repositories/farmer-repository";
import { startRecording, type Recording } from "@/providers/speech/recorder";
import type { InputMode, Intent, LanguageCode, Utterance } from "@/types";
import { PhoneSimulator } from "./PhoneSimulator";
import { ConversationPanel, type Entry, type NewEntry, type VoiceStatus } from "./ConversationPanel";
import { DemoInspector } from "./DemoInspector";

const CONFIDENCE_THRESHOLD = 0.6;
const NOISY_CONFIDENCE = 0.42; // what the noise toggle reports for transcript input (labelled as simulated)
const newId = () => `session-demo-${Math.random().toString(36).slice(2, 10)}`;
const FIRST_ID = "session-demo-new"; // fixed for the server render, so hydration matches
const sleep = (ms: number, token: { cancelled: boolean }) =>
  new Promise<void>((res) => { const t = setTimeout(res, ms); if (token.cancelled) clearTimeout(t); });

const makeDeps = (outage: boolean): MachineDeps => ({
  repo: jsonFarmerRepository,
  payments: createPaymentLookup({ unavailable: () => outage }),
  confidenceThreshold: CONFIDENCE_THRESHOLD,
});
const noSubscribe = () => () => {};

// public/voice/manifest.json: per voice and language, the hashes of the lines that have a clip
type VoicePack = { voices: { id: string; name: string; languages: Partial<Record<LanguageCode, string[]>> }[] };
// same key as scripts/make-voice-pack.mts and the server cache: sha256 of the spoken text, 24 hex
async function textHash(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 24);
}
const micAvailable = () => typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia);
const MAX_HOLD_MS = 15_000; // a longer turn is cut off and sent
// a line's audio can be kept when it holds no caller data: at most which scheme it is about
const cacheable = (u: Utterance) => !u.freeText && Object.keys(u.params ?? {}).every((k) => k === "schemeId");
// lines that need record values (code, amount, scheme) are made during the call
const FIXED_SKIP = new Set(["M03", "M04", "M05", "M06", "M07", "M08"]);

type Understood = { intent: Intent; language: LanguageCode | null; english: string };
const AI_STEP: Partial<Record<Session["state"], string>> = { AWAITING_INTENT: "intent", OTP_CONFIRMATION: "confirm_code", CALLBACK_OFFER: "callback" };
// same language family (Odia and Sambalpuri) is not a switch: the caller chose the dialect
const family = (l: LanguageCode) => l.split("-")[0];

export type VoiceState = "idle" | "listening" | "processing" | "speaking";

export function CallScreen() {
  const [phone, setPhone] = useState(DEMO_FARMERS[0].demoPhone);
  const [session, setSession] = useState<Session>(() => createSession(DEMO_FARMERS[0].demoPhone, DEMO_FARMERS[0].preferredLanguage, FIRST_ID));
  const [entries, setEntries] = useState<Entry[]>([]);
  const [voice, setVoice] = useState<VoiceState>("idle");
  const [noise, setNoise] = useState(false);
  const [outage, setOutage] = useState(false);
  const [liveSpeech, setLiveSpeech] = useState(false);
  const speechSupported = useSyncExternalStore(noSubscribe, micAvailable, () => false);
  const [notice, setNotice] = useState<string | null>(null);
  const [callStart, setCallStart] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [ai, setAi] = useState({ available: false, model: "", on: true, autoDetect: true, error: null as string | null });

  const sessionRef = useRef(session);
  const outageRef = useRef(outage);
  const speakToken = useRef({ cancelled: false });
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recording = useRef<Recording | null>(null);
  const silenceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const entrySeq = useRef(0);
  const aiRef = useRef(ai);
  const [savedVoice, setSavedVoice] = useState({ on: true, selected: null as string | null, voices: [] as SavedVoice[], error: null as string | null, loading: true });
  const voiceRef = useRef(savedVoice);
  const packRef = useRef<VoicePack>({ voices: [] });
  const phrasings = useRef(new Map<LanguageCode, Promise<AiPhrasing | null>>());
  const numberKits = useRef(new Map<LanguageCode, Promise<NumberKit | null>>());

  useEffect(() => { outageRef.current = outage; }, [outage]);
  useEffect(() => { aiRef.current = ai; }, [ai]);
  useEffect(() => { voiceRef.current = savedVoice; }, [savedVoice]);
  useEffect(() => {
    // Voices come from the bundled voice pack (public/voice, works anywhere) and, when it runs on
    // this machine, Vaani Studio (any line, any language). Studio missing is normal for the public app.
    Promise.all([
      fetch("/voice/manifest.json").then((r) => (r.ok ? (r.json() as Promise<VoicePack>) : { voices: [] })).catch(() => ({ voices: [] }) as VoicePack),
      fetch("/api/voice/voices").then(async (r) => (r.ok ? ((await r.json()) as { voices: SavedVoice[] }).voices : [])).catch(() => [] as SavedVoice[]),
    ]).then(([pack, studio]) => {
      packRef.current = pack;
      const voices: SavedVoice[] = [...pack.voices.map((v) => ({ id: v.id, name: v.name, gender: null })), ...studio.filter((s) => !pack.voices.some((v) => v.id === s.id))];
      const preferred = voices.find((v) => v.id === "sachin") ?? voices[0];
      setSavedVoice((v) => ({ ...v, voices, selected: v.selected ?? preferred?.id ?? null, loading: false, error: null }));
    });
  }, []);

  // One line in the saved voice: the bundled clip if the pack has it, otherwise made by Vaani Studio.
  // null (and a notice) if neither can.
  const savedVoiceClip = async (text: string, voice: string, language: LanguageCode, cacheable: boolean): Promise<string | null> => {
    const packed = packRef.current.voices.find((v) => v.id === voice)?.languages[language];
    if (packed) {
      const hash = await textHash(text);
      if (packed.includes(hash)) return `/voice/${voice}/${language}/${hash}.wav`;
    }
    return fetch("/api/voice/speak", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text, voice, language, cacheable }),
    })
      .then(async (r) => {
        if (r.ok) return URL.createObjectURL(await r.blob());
        const e = (await r.json().catch(() => null)) as { error?: { message?: string } } | null;
        throw new Error(e?.error?.message ?? `Voice failed (${r.status})`);
      })
      .catch((e: Error) => { setSavedVoice((v) => ({ ...v, error: packed ? null : e.message })); return null; });
  };
  useEffect(() => {
    fetch("/api/ai/status").then((r) => r.json()).then((s: { enabled: boolean; model: string }) =>
      setAi((a) => ({ ...a, available: s.enabled, model: s.model }))).catch(() => {});
  }, []);

  // Native wording for a language with no hand-written text. Fetched once per language; a failure
  // leaves the line marked unavailable (with its English meaning) and can be retried.
  const phrasingFor = (language: LanguageCode): Promise<AiPhrasing | null> => {
    if (hasWrittenText(language) || !aiRef.current.available || !aiRef.current.on) return Promise.resolve(null);
    let p = phrasings.current.get(language);
    if (!p) {
      p = fetch(`/api/ai/phrase?language=${encodeURIComponent(language)}`)
        .then(async (r) => {
          if (r.ok) return (await r.json()) as AiPhrasing;
          const e = (await r.json().catch(() => null)) as { error?: { message?: string } } | null;
          throw new Error(e?.error?.message ?? `AI phrasing failed (${r.status})`);
        })
        .catch((err: Error) => { phrasings.current.delete(language); setAi((a) => ({ ...a, error: err.message })); return null; });
      phrasings.current.set(language, p);
    }
    return p;
  };

  // Number words for the voice. Odia is built in; other languages need AI. null: speak the screen text.
  const kitFor = (language: LanguageCode): Promise<NumberKit | null> => {
    let p = numberKits.current.get(language);
    if (!p) {
      p = fetch(`/api/ai/numbers?language=${encodeURIComponent(language)}`)
        .then((r) => (r.ok ? (r.json() as Promise<NumberKit>) : null))
        .catch(() => null)
        .then((kit) => { if (!kit) numberKits.current.delete(language); return kit; });
      numberKits.current.set(language, p);
    }
    return p;
  };

  // Pre-make the lines that never change (greeting, prompts, goodbyes) in the chosen voice, one at a
  // time, so they play at once during a call. Cached on the server; a line already made returns at once.
  useEffect(() => {
    const voice = savedVoice.on ? savedVoice.selected : null;
    if (!voice) return;
    let stopped = false;
    (async () => {
      const language = session.language;
      const [phrasing, kit] = await Promise.all([phrasingFor(language), kitFor(language)]);
      for (const id of MESSAGE_IDS) {
        const utt = { messageId: id };
        if (stopped || !cacheable(utt) || FIXED_SKIP.has(id)) continue;
        const text = kit ? spokenText(utt, language, kit, phrasing) : renderMessage(utt, language, phrasing).text;
        if (!text) continue;
        await fetch("/api/voice/speak", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ text, voice, language, cacheable: true }),
        }).catch(() => {});
      }
    })();
    return () => { stopped = true; };
  }, [savedVoice.on, savedVoice.selected, session.language, ai.available]);

  // Get a language ready as soon as it is chosen: wording and number words take a while the first time.
  useEffect(() => {
    if (!ai.available) return;
    void phrasingFor(session.language);
    void kitFor(session.language);
  }, [session.language, ai.available, ai.on]);

  // What the caller meant, in any language. Codes never go to the AI; on any failure the keyword
  // parser decides instead.
  const understand = async (text: string, s: Session): Promise<Understood | null> => {
    const step = AI_STEP[s.state];
    if (!step || !aiRef.current.available || !aiRef.current.on) return null;
    try {
      const r = await fetch("/api/ai/understand", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text, step, language: s.language }),
      });
      if (!r.ok) {
        const e = (await r.json().catch(() => null)) as { error?: { message?: string } } | null;
        setAi((a) => ({ ...a, error: e?.error?.message ?? `AI understanding failed (${r.status})` }));
        return null;
      }
      setAi((a) => (a.error ? { ...a, error: null } : a));
      return (await r.json()) as Understood;
    } catch {
      return null;
    }
  };
  useEffect(() => {
    if (callStart === null) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [callStart]);

  const stopAudio = () => {
    speakToken.current.cancelled = true;
    speakToken.current = { cancelled: false };
    audioRef.current?.pause();
  };
  const stopListening = () => {
    if (silenceTimer.current) clearTimeout(silenceTimer.current);
    recording.current?.cancel();
    recording.current = null;
  };

  const addEntry = (e: NewEntry) => {
    const key = ++entrySeq.current;
    setEntries((xs) => [...xs, { ...e, key, at: Date.now() } as Entry]);
    return key;
  };
  const setEntryVoice = (key: number, voice: VoiceStatus) =>
    setEntries((xs) => xs.map((x) => (x.key === key && x.kind === "vaani" ? { ...x, voice } : x)));

  // Speaks each message: the reviewed clip if there is one, otherwise the text stays on screen for a
  // reading pause. Never another language's audio (docs/VOICE_AND_LANGUAGE.md §8).
  const speak = useCallback(async (utterances: Utterance[], language: LanguageCode, token: { cancelled: boolean }) => {
    const phrasing = await phrasingFor(language);
    const msgs = utterances.map((utt) => renderMessage(utt, language, phrasing));
    // ask for every line's audio at once: the next line is being made while this one plays
    const voiceId = voiceRef.current.on ? voiceRef.current.selected : null;
    const kit = voiceId ? await kitFor(language) : null;
    // the voice gets numbers as words; the screen keeps the written form
    const clips = msgs.map((m, i) => {
      if (m.audioPath || !m.text || !voiceId) return null;
      const said = kit ? spokenText(utterances[i], language, kit, phrasing) ?? m.text : m.text;
      return savedVoiceClip(said, voiceId, language, cacheable(utterances[i]));
    });
    const name = voiceId ? voiceRef.current.voices.find((v) => v.id === voiceId)?.name ?? voiceId : "";
    for (const [i, utt] of utterances.entries()) {
      if (token.cancelled) return;
      const msg = msgs[i];
      // shown as soon as Vaani decides it, even if the caller cuts in before the audio is ready
      const key = addEntry({ kind: "vaani", utterance: utt, language, rendered: msg, voice: clips[i] ? { state: "preparing", name } : undefined });
      setVoice(clips[i] ? "processing" : "speaking");
      const clip = clips[i] ? await clips[i] : null;
      if (clips[i]) setEntryVoice(key, { state: token.cancelled ? "interrupted" : clip ? "spoken" : "failed", name });
      if (token.cancelled) return;
      setVoice("speaking");
      const src = msg.audioPath ?? clip;
      if (src) {
        await new Promise<void>((res) => {
          const a = audioRef.current ?? (audioRef.current = new Audio());
          a.src = src;
          a.onended = a.onerror = () => res();
          a.play().catch(() => res());
        });
      } else {
        const len = (msg.text ?? msg.english).length;
        await sleep(Math.min(4500, Math.max(1600, 900 + len * 32)), token);
      }
    }
    if (!token.cancelled) setVoice("idle");
  }, []);

  const dispatch = useCallback(async (first: MachineEvent) => {
    let event: MachineEvent | null = first;
    while (event) {
      const step = reduce(sessionRef.current, event, makeDeps(outageRef.current));
      sessionRef.current = step.session;
      setSession(step.session);
      if (step.session.state === "ENDED") { stopListening(); setCallStart(null); }
      if (step.say.length === 0) { setVoice("idle"); return; }
      const token = speakToken.current;
      setVoice("speaking"); // keeps hands-free listening off until the line has been heard
      await speak(step.say, step.session.language, token);
      // results are read one at a time; once one has been heard, move to the next (or the callback offer)
      const state = sessionRef.current.state;
      event = !token.cancelled && (state === "RESULT_NATIONAL" || state === "RESULT_STATE") ? { type: "CONTINUE" } : null;
    }
  }, [speak]);

  const startCall = async () => {
    const s = createSession(phone, sessionRef.current.language, newId());
    sessionRef.current = s;
    setSession(s);
    setEntries([]);
    setNotice(null);
    setCallStart(Date.now());
    setNow(Date.now());
    await dispatch({ type: "START_CALL" });
    await sleep(700, speakToken.current); // ringing
    await dispatch({ type: "CONNECTED" });
  };

  const endCall = () => {
    stopAudio();
    stopListening();
    setVoice("idle");
    dispatch({ type: "END_CALL" });
  };

  const reset = () => {
    stopAudio();
    stopListening();
    setVoice("idle");
    setEntries([]);
    setNotice(null);
    setCallStart(null);
    const s = createSession(phone, sessionRef.current.language, newId());
    sessionRef.current = s;
    setSession(s);
  };

  const sendText = async (text: string, mode: InputMode, confidence: number | null) => {
    const s = sessionRef.current;
    if (s.state === "IDLE" || s.state === "ENDED") return;
    const otpStep = s.state === "OTP_REQUESTED" || s.state === "OTP_CAPTURED";
    stopAudio(); // the farmer interrupted: Vaani stops talking and listens
    setVoice("processing");
    // Our own rules first: keywords, and the script the words are written in. Cloud AI is asked only
    // about words they cannot explain, and never about a low-confidence transcript.
    const local = parseIntent(text);
    const known = local.intent !== "OUT_OF_SCOPE" && local.intent !== "UNKNOWN";
    const lowConfidence = confidence !== null && confidence < CONFIDENCE_THRESHOLD;
    const heard = lowConfidence || known ? null : await understand(text, s);
    if (sessionRef.current !== s) return; // the call moved on (ended, reset) while the AI was thinking
    const detected = heard?.language ?? scriptLanguage(text);
    const switchTo = detected && aiRef.current.autoDetect && family(detected) !== family(s.language) ? detected : undefined;
    const asked = heard?.intent === "CHANGE_LANGUAGE" ? heard.language ?? undefined : local.language;
    // the code itself is never kept on screen or in state: the transcript shows dots
    addEntry({ kind: "farmer", text: otpStep ? "• • • •" : text, mode, confidence, masked: otpStep, understood: heard ? { intent: heard.intent, english: heard.english, language: heard.language } : null });
    // A question outside the payment check, asked while Vaani waits to hear what the caller wants:
    // answered from the internet. The state machine is not involved; Vaani keeps listening after.
    if (s.state === "AWAITING_INTENT" && heard?.intent === "OUT_OF_SCOPE" && !switchTo && !asked) {
      const r = await fetch("/api/ai/answer", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question: text, language: s.language }),
      }).catch(() => null);
      const body = r?.ok ? ((await r.json().catch(() => null)) as { text?: string } | null) : null;
      if (sessionRef.current !== s) return;
      if (body?.text) {
        setVoice("speaking");
        await speak([{ messageId: "M13", freeText: body.text }], s.language, speakToken.current);
        return;
      }
    }
    dispatch({ type: "INPUT", text, mode, confidence, intent: heard?.intent, language: asked ?? switchTo });
  };

  const sendTranscript = (text: string) => sendText(text, "transcript", noise ? NOISY_CONFIDENCE : null);

  const pressKey = (key: string) => {
    const s = sessionRef.current;
    if (s.state === "IDLE" || s.state === "ENDED") return;
    const masked = /\d/.test(key) && (s.state === "OTP_REQUESTED" || s.state === "OTP_CAPTURED");
    addEntry({ kind: "farmer", text: masked ? "•" : key, mode: "keypad", confidence: null, masked });
    stopAudio();
    dispatch({ type: "KEY", key });
  };

  // Push to talk: record while held, then Vaani's own recogniser (on this machine) writes it down.
  const holdToSpeak = async (handsFree = false) => {
    if (!liveSpeech || voice === "speaking" || recording.current) return;
    setNotice(null);
    try {
      recording.current = await startRecording(handsFree ? (heard) => void releaseToSpeak(heard) : undefined);
    } catch {
      setNotice("Microphone permission was refused. Use the demo transcript or the keypad.");
      return;
    }
    setVoice("listening");
    silenceTimer.current = setTimeout(() => void releaseToSpeak(), MAX_HOLD_MS);
  };

  const releaseToSpeak = async (heard = true) => {
    const rec = recording.current;
    if (!rec) return;
    recording.current = null;
    if (silenceTimer.current) clearTimeout(silenceTimer.current);
    if (!heard) {
      rec.cancel();
      setVoice("idle");
      dispatch({ type: "SILENCE" });
      return;
    }
    setVoice("processing");
    const s = sessionRef.current;
    const form = new FormData();
    form.append("audio", await rec.stop(), "turn.wav");
    form.append("preferredLanguage", s.language);
    const r = await fetch("/api/speech/transcribe", { method: "POST", body: form }).catch(() => null);
    const body = r ? ((await r.json().catch(() => null)) as { transcript?: string; confidence?: number | null; error?: { message: string } } | null) : null;
    if (!r?.ok || typeof body?.transcript !== "string") {
      setVoice("idle");
      setNotice(`${body?.error?.message ?? "Speech recognition is unavailable."} Use the demo transcript or the keypad.`);
      return;
    }
    if (!body.transcript.trim()) {
      setVoice("idle");
      dispatch({ type: "SILENCE" }); // held the button but said nothing
      return;
    }
    void sendText(body.transcript, "voice", body.confidence ?? null);
  };

  // Hands-free: with Live speech on, Vaani listens by itself whenever it has finished speaking.
  useEffect(() => {
    const s = session.state;
    if (!liveSpeech || voice !== "idle" || s === "IDLE" || s === "CALLING" || s === "ENDED") return;
    const t = setTimeout(() => void holdToSpeak(true), 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveSpeech, voice, session.state]);

  const changeLanguage = (language: LanguageCode) => {
    const s = sessionRef.current;
    if (s.state === "IDLE" || s.state === "ENDED") {
      const next = { ...s, language };
      sessionRef.current = next;
      setSession(next);
      return;
    }
    stopAudio();
    dispatch({ type: "SET_LANGUAGE", language });
  };

  const choosePhone = (p: string) => {
    if (sessionRef.current.state !== "IDLE" && sessionRef.current.state !== "ENDED") return;
    setPhone(p);
    const f = DEMO_FARMERS.find((x) => x.demoPhone === p);
    const s = createSession(p, f?.preferredLanguage ?? "or", newId());
    sessionRef.current = s;
    setSession(s);
    setEntries([]);
  };

  useEffect(() => () => { stopAudio(); stopListening(); }, []);

  const elapsed = callStart ? Math.max(0, Math.floor((now - callStart) / 1000)) : 0;

  return (
    <div className="mx-auto flex min-h-dvh max-w-[1440px] flex-col gap-4 p-4 lg:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-baseline gap-3">
          <h1 className="text-xl font-semibold tracking-tight">Vaani Kisan</h1>
          <span className="font-odia text-steel-ink" lang="or" aria-hidden="true">ବାଣୀ</span>
          <span className="text-sm text-ink-2">Ask by voice whether a Kisan payment arrived</span>
        </div>
        <p className="rounded-full bg-warn-bg px-3 py-1 text-xs font-semibold text-warn">DEMO DATA · not a government service</p>
      </header>

      <main className="grid flex-1 grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)]">
        <PhoneSimulator
          phone={phone}
          session={session}
          voice={voice}
          elapsed={elapsed}
          liveSpeech={liveSpeech}
          notice={notice}
          onPhone={choosePhone}
          onLanguage={changeLanguage}
          onStart={startCall}
          onEnd={endCall}
          onKey={pressKey}
          onHoldStart={() => void holdToSpeak()}
          onHoldEnd={() => void releaseToSpeak()}
        />
        <ConversationPanel entries={entries} session={session} />
        <DemoInspector
          session={session}
          noise={noise}
          outage={outage}
          liveSpeech={liveSpeech}
          speechSupported={speechSupported}
          onNoise={setNoise}
          onOutage={setOutage}
          onLiveSpeech={setLiveSpeech}
          onTranscript={sendTranscript}
          onSilence={() => dispatch({ type: "SILENCE" })}
          onReset={reset}
          ai={ai}
          savedVoice={savedVoice}
          onSavedVoice={(patch) => setSavedVoice((v) => ({ ...v, ...patch }))}
          onAi={(patch) => setAi((a) => ({ ...a, ...patch }))}
        />
      </main>
    </div>
  );
}
