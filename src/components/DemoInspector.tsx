"use client";

import { useState } from "react";
import type { Session } from "@/domain/conversation/machine";
import { LANGUAGE_PACKS } from "@/domain/messages/catalogue";
import { jsonFarmerRepository } from "@/repositories/farmer-repository";

const ODIA_WORDS = ["shunya", "eka", "dui", "tini", "chari", "pancha", "chha", "sata", "atha", "naa"];

const SAMPLES = [
  { label: "Ask about payment", text: "ମୋ କିଷାନ ଟଙ୍କା ଆସିଲା କି?" },
  { label: "Yes", text: "ହଁ" },
  { label: "No", text: "ନା" },
  { label: "Repeat", text: "ପୁଣି କୁହନ୍ତୁ" },
  { label: "Change language", text: "bhasa badalantu" },
  { label: "Off-topic", text: "What will the weather be tomorrow?" },
];

type Props = {
  session: Session;
  noise: boolean;
  outage: boolean;
  liveSpeech: boolean;
  speechSupported: boolean;
  onNoise(v: boolean): void;
  onOutage(v: boolean): void;
  onLiveSpeech(v: boolean): void;
  onTranscript(text: string): void;
  onSilence(): void;
  onReset(): void;
  ai: { available: boolean; model: string; on: boolean; autoDetect: boolean; error: string | null };
  onAi(patch: Partial<{ on: boolean; autoDetect: boolean }>): void;
  savedVoice: { on: boolean; selected: string | null; voices: { id: string; name: string; gender: string | null }[]; error: string | null; loading: boolean };
  onSavedVoice(patch: Partial<{ on: boolean; selected: string; error: null }>): void;
};

export function DemoInspector(p: Props) {
  const [draft, setDraft] = useState("");
  const farmer = jsonFarmerRepository.findByPhone(p.session.demoPhone);
  const pack = LANGUAGE_PACKS[p.session.language];
  const inCall = p.session.state !== "IDLE" && p.session.state !== "ENDED";

  const submit = (text: string) => {
    if (!text.trim()) return;
    p.onTranscript(text.trim());
    setDraft("");
  };

  return (
    <aside aria-labelledby="insp-h" className="flex flex-col gap-3">
      <h2 id="insp-h" className="sr-only">Demo inspector</h2>

      <Card title="Say something">
        <form onSubmit={(e) => { e.preventDefault(); submit(draft); }} className="flex gap-2">
          <label htmlFor="transcript" className="sr-only">Demo transcript</label>
          <input
            id="transcript"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            disabled={!inCall}
            placeholder={inCall ? "Type what the farmer says" : "Start a call first"}
            autoComplete="off"
            className="h-10 min-w-0 flex-1 rounded-lg border border-line bg-cream px-3 text-base text-ink placeholder:text-ink-3 disabled:opacity-60 sm:text-sm"
          />
          <button type="submit" disabled={!inCall || !draft.trim()} className="h-10 rounded-lg bg-ink px-4 text-sm font-medium text-cream transition-colors hover:bg-[#2E3E4E] disabled:opacity-40">
            Send
          </button>
        </form>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {SAMPLES.map((s) => (
            <Chip key={s.label} disabled={!inCall} onClick={() => submit(s.text)} title={s.text}>{s.label}</Chip>
          ))}
          {farmer && (
            <Chip disabled={!inCall} onClick={() => submit(farmer.demoOtp.split("").map((d) => ODIA_WORDS[Number(d)]).join(" "))}>Say the demo code</Chip>
          )}
          <Chip disabled={!inCall} onClick={p.onSilence}>Stay silent</Chip>
        </div>
      </Card>

      <Card title="Vaani's voice">
        {p.savedVoice.voices.length > 0 ? (
          <>
            <label className="flex flex-col gap-1 text-xs font-medium text-ink-2">
              Saved voice from Vaani Studio
              <select
                value={p.savedVoice.selected ?? ""}
                onChange={(e) => p.onSavedVoice({ selected: e.target.value, error: null })}
                disabled={!p.savedVoice.on}
                className="h-10 rounded-lg border border-line bg-cream px-2 text-sm text-ink disabled:opacity-60"
              >
                {p.savedVoice.voices.map((v) => (
                  <option key={v.id} value={v.id}>{v.name}{v.gender ? ` · ${v.gender}` : ""}</option>
                ))}
              </select>
            </label>
            <Toggle checked={p.savedVoice.on} onChange={(on) => p.onSavedVoice({ on })} label="Speak every line in this voice" hint="Cloned on this machine's GPU. The first line loads the model and can take a minute." />
          </>
        ) : (
          <p className="text-sm text-ink-2">{p.savedVoice.loading ? "Looking for Vaani Studio…" : "No saved voices: lines are shown, not spoken."}</p>
        )}
        {p.savedVoice.error && <p role="alert" className="mt-1 rounded-lg bg-danger-bg px-3 py-2 text-xs text-danger">{p.savedVoice.error}</p>}
      </Card>

      <Card title="AI replies (Gemini)">
        {p.ai.available ? (
          <>
            <Toggle checked={p.ai.on} onChange={(on) => p.onAi({ on })} label="Understand any language, reply in it" hint={`${p.ai.model}. Words only: codes, amounts and farmer records never go to the AI.`} />
            <Toggle checked={p.ai.autoDetect} disabled={!p.ai.on} onChange={(autoDetect) => p.onAi({ autoDetect })} label="Switch to the caller's language" hint="If the farmer answers in Hindi, Vaani carries on in Hindi" />
            {p.ai.error && <p role="alert" className="mt-1 rounded-lg bg-danger-bg px-3 py-2 text-xs text-danger">{p.ai.error} Falling back to keywords and written text.</p>}
          </>
        ) : (
          <p className="text-sm text-ink-2">
            Off. Add <code className="rounded bg-sunk px-1 font-mono text-xs">GEMINI_API_KEY=…</code> to <code className="rounded bg-sunk px-1 font-mono text-xs">.env.local</code> and restart. Without it Vaani understands Odia, Hindi and English keywords and speaks only hand-written Odia.
          </p>
        )}
      </Card>

      <Card title="Conditions">
        <Toggle checked={p.noise} onChange={p.onNoise} label="Noisy line" hint="Typed input arrives with low recognition confidence (simulated 0.42)" />
        <Toggle checked={p.outage} onChange={p.onOutage} label="Payment data unavailable" hint="The lookup fails; Vaani must not guess" />
        <Toggle
          checked={p.liveSpeech}
          onChange={p.onLiveSpeech}
          disabled={!p.speechSupported}
          label="Live speech (Vaani)"
          hint={p.speechSupported ? "Hold the talk button and speak. Vaani's own recogniser on this machine writes it down; audio never leaves it." : "No microphone access in this browser"}
        />
      </Card>

      <Card title="Session">
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-sm">
          <dt className="text-ink-3">State</dt>
          <dd className="font-mono text-xs leading-5" data-testid="session-state">{p.session.state}</dd>
          <dt className="text-ink-3">Language</dt>
          <dd>
            {pack.displayName} <span className="ml-1 rounded bg-warn-bg px-1.5 py-0.5 text-[11px] font-medium text-warn">{pack.reviewStatus}</span>
          </dd>
          <dt className="text-ink-3">Code tries</dt>
          <dd className="tabular-nums">{p.session.otpAttempts} of 2</dd>
          <dt className="text-ink-3">Unclear</dt>
          <dd className="tabular-nums">{p.session.failures} of 3{p.session.keypadEnabled ? " · keypad on" : ""}</dd>
          <dt className="text-ink-3">Callback</dt>
          <dd>{p.session.callbackPreference === null ? "not asked" : p.session.callbackPreference ? "wanted (simulated)" : "declined"}</dd>
        </dl>
        <p className="mt-2 text-xs text-ink-2">{pack.limitations}</p>
      </Card>

      <Card title="Demo record">
        {farmer ? (
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-sm">
            <dt className="text-ink-3">Farmer</dt><dd>{farmer.displayName}, {farmer.district}</dd>
            <dt className="text-ink-3">Demo code</dt><dd className="font-mono tabular-nums">{farmer.demoOtp}</dd>
            <dt className="text-ink-3">PM-KISAN</dt><dd className="font-mono text-xs leading-5">{farmer.nationalScheme.status}</dd>
            <dt className="text-ink-3">CM-KISAN</dt><dd className="font-mono text-xs leading-5">{farmer.stateScheme?.status ?? "no record"}</dd>
          </dl>
        ) : (
          <p className="text-sm text-ink-2">No record for {p.session.demoPhone}. Vaani should say it found no registration.</p>
        )}
        <p className="mt-2 text-xs text-ink-3">Synthetic test data. No real farmer, phone number, Aadhaar or payment.</p>
      </Card>

      <Card title="Event log">
        {p.session.log.length === 0 ? (
          <p className="text-sm text-ink-2">Events appear here once a call starts.</p>
        ) : (
          <ol className="max-h-56 space-y-1 overflow-y-auto font-mono text-[11px] leading-4 text-ink-2">
            {p.session.log.map((e) => (
              <li key={e.seq} className="break-words">
                {e.seq}. {e.event} · {e.from}→{e.to}{e.messages.length ? ` · ${e.messages.join(", ")}` : ""}{e.note ? ` · ${e.note}` : ""}
              </li>
            ))}
          </ol>
        )}
        <button type="button" onClick={p.onReset} className="mt-3 h-9 rounded-lg border border-line px-3 text-sm font-medium transition-colors hover:bg-sunk">
          Reset demo
        </button>
      </Card>
    </aside>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-4">
      <h3 className="mb-2 text-sm font-semibold">{title}</h3>
      {children}
    </section>
  );
}

function Chip(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...props}
      className="min-h-8 rounded-full border border-line bg-cream px-3 text-xs font-medium text-ink transition-colors hover:border-steel hover:bg-sunk disabled:opacity-40 disabled:hover:border-line disabled:hover:bg-cream"
    />
  );
}

function Toggle({ checked, onChange, label, hint, disabled }: { checked: boolean; onChange(v: boolean): void; label: string; hint: string; disabled?: boolean }) {
  return (
    <label className={`flex items-start gap-3 py-1.5 ${disabled ? "opacity-60" : ""}`}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-4 accent-[#44617C]" />
      <span className="min-w-0">
        <span className="block text-sm font-medium">{label}</span>
        <span className="block text-xs text-ink-2">{hint}</span>
      </span>
    </label>
  );
}
