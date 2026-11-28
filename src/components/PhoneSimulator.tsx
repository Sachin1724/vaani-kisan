"use client";

import type { Session } from "@/domain/conversation/machine";
import { LANGUAGE_PACKS, LANGUAGE_CODES } from "@/domain/messages/catalogue";
import { DEMO_FARMERS, UNREGISTERED_PHONE } from "@/repositories/farmer-repository";
import type { LanguageCode } from "@/types";
import type { VoiceState } from "./CallScreen";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"];
const KEY_HINT: Record<string, string> = { "1": "yes", "2": "no", "*": "repeat", "#": "clear" };

const VOICE_LABEL: Record<VoiceState, string> = {
  idle: "Your turn",
  listening: "Listening…",
  processing: "Checking…",
  speaking: "Vaani is speaking",
};

const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

type Props = {
  phone: string;
  session: Session;
  voice: VoiceState;
  elapsed: number;
  liveSpeech: boolean;
  notice: string | null;
  onPhone(p: string): void;
  onLanguage(l: LanguageCode): void;
  onStart(): void;
  onEnd(): void;
  onKey(k: string): void;
  onHoldStart(): void;
  onHoldEnd(): void;
};

export function PhoneSimulator(p: Props) {
  const inCall = p.session.state !== "IDLE" && p.session.state !== "ENDED";
  const status = p.session.state === "CALLING" ? "Ringing…" : inCall ? mmss(p.elapsed) : p.session.state === "ENDED" ? "Call ended" : "Ready";

  return (
    <section aria-labelledby="phone-h" className="flex flex-col gap-3">
      <h2 id="phone-h" className="sr-only">Phone simulator</h2>

      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-line bg-surface p-3">
        <label className="flex min-w-0 flex-col gap-1 text-xs font-medium text-ink-2">
          Demo caller
          <select
            value={p.phone}
            disabled={inCall}
            onChange={(e) => p.onPhone(e.target.value)}
            className="h-10 min-w-0 rounded-lg border border-line bg-cream px-2 text-sm text-ink disabled:opacity-60"
          >
            {DEMO_FARMERS.map((f) => (
              <option key={f.id} value={f.demoPhone}>{f.displayName} · {f.demoPhone}</option>
            ))}
            <option value={UNREGISTERED_PHONE}>Unregistered · {UNREGISTERED_PHONE}</option>
          </select>
        </label>
        <label className="flex min-w-0 flex-col gap-1 text-xs font-medium text-ink-2">
          Language
          <select
            value={p.session.language}
            onChange={(e) => p.onLanguage(e.target.value as LanguageCode)}
            className="h-10 min-w-0 rounded-lg border border-line bg-cream px-2 text-sm text-ink"
          >
            {LANGUAGE_CODES.map((c) => (
              <option key={c} value={c}>{LANGUAGE_PACKS[c].displayName}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="mx-auto w-full max-w-[340px] rounded-[2.25rem] bg-ink p-3 shadow-[0_20px_40px_-24px_rgb(30_42_54/0.55)]">
        <div className="flex flex-col gap-4 rounded-[1.75rem] bg-[#26343F] px-4 pb-5 pt-6 text-cream">
          <div className="text-center">
            <p className="text-xs uppercase tracking-[0.14em] text-[#A9BDD1]">Vaani Kisan helpline · demo</p>
            <p className="mt-1 font-odia text-2xl font-semibold" lang="or">ବାଣୀ</p>
            <p className="mt-1 text-sm tabular-nums text-[#C9D6E2]" aria-live="polite">{status}</p>
          </div>

          <div
            className="flex h-12 items-center justify-center gap-2 rounded-xl bg-[#2E3E4E] text-sm"
            aria-live="polite"
            data-testid="voice-state"
          >
            {inCall ? (
              <>
                <span className={`size-2 rounded-full ${p.voice === "speaking" ? "bg-steel animate-pulse" : p.voice === "listening" ? "bg-[#E7A05C] animate-pulse" : "bg-[#9FC6AE]"}`} aria-hidden="true" />
                {VOICE_LABEL[p.voice]}
              </>
            ) : (
              <span className="text-[#A9BDD1]">{p.session.state === "ENDED" ? "Start a new call to try again" : "Press call to begin"}</span>
            )}
          </div>

          {p.session.keypadEnabled && inCall && (
            <p className="rounded-lg bg-[#3A4B5B] px-3 py-2 text-center text-xs text-cream">Keypad on: press 1 for yes, 2 for no</p>
          )}

          <div className="grid grid-cols-3 gap-2" role="group" aria-label="Keypad">
            {KEYS.map((k) => (
              <button
                key={k}
                type="button"
                disabled={!inCall}
                onClick={() => p.onKey(k)}
                aria-label={KEY_HINT[k] ? `${k}, ${KEY_HINT[k]}` : k}
                className="flex h-14 flex-col items-center justify-center rounded-full bg-[#33444F] text-xl font-medium tabular-nums transition-colors hover:bg-[#3E5160] active:bg-[#4A5F70] disabled:opacity-40"
              >
                {k}
                {KEY_HINT[k] && <span className="text-[10px] font-normal uppercase tracking-wide text-[#A9BDD1]">{KEY_HINT[k]}</span>}
              </button>
            ))}
          </div>

          {p.liveSpeech && inCall && (
            <button
              type="button"
              onPointerDown={p.onHoldStart}
              onPointerUp={p.onHoldEnd}
              onPointerLeave={p.onHoldEnd}
              onKeyDown={(e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); p.onHoldStart(); } }}
              onKeyUp={(e) => { if (e.key === " " || e.key === "Enter") p.onHoldEnd(); }}
              disabled={p.voice === "speaking"}
              className="h-12 rounded-xl bg-cream text-sm font-semibold text-ink transition-colors hover:bg-white disabled:opacity-50"
            >
              {p.voice === "listening" ? "Release to send" : "Hold to speak"}
            </button>
          )}
          {p.notice && <p role="alert" className="rounded-lg bg-[#4A3A2A] px-3 py-2 text-xs text-[#F6EBD3]">{p.notice}</p>}

          <div className="flex justify-center pt-1">
            {inCall ? (
              <button type="button" onClick={p.onEnd} className="h-14 w-36 rounded-full bg-danger text-sm font-semibold text-white transition-colors hover:bg-[#9A1F18]">
                End call
              </button>
            ) : (
              <button type="button" onClick={p.onStart} className="h-14 w-36 rounded-full bg-ok text-sm font-semibold text-white transition-colors hover:bg-[#265A42]">
                {p.session.state === "ENDED" ? "Call again" : "Call Vaani"}
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
