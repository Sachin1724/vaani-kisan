"use client";

import { useEffect, useRef } from "react";
import type { Session } from "@/domain/conversation/machine";
import type { RenderedMessage } from "@/domain/messages/catalogue";
import { LANGUAGE_BY_CODE } from "@/data/languages/registry";
import type { InputMode, Intent, LanguageCode, Utterance } from "@/types";

export type Entry =
  | { key: number; at: number; kind: "vaani"; utterance: Utterance; language: LanguageCode; rendered: RenderedMessage; voice?: VoiceStatus }
  | { key: number; at: number; kind: "farmer"; text: string; mode: InputMode; confidence: number | null; masked: boolean; understood?: Understood | null };

export type VoiceStatus = { state: "preparing" | "spoken" | "failed" | "interrupted"; name: string };

type Understood = { intent: Intent; english: string; language: LanguageCode | null };

export type NewEntry = Entry extends infer E ? (E extends Entry ? Omit<E, "key" | "at"> : never) : never;

const MODE_LABEL: Record<InputMode, string> = { transcript: "typed transcript", voice: "voice", keypad: "keypad" };

export function ConversationPanel({ entries, session }: { entries: Entry[]; session: Session }) {
  const end = useRef<HTMLDivElement>(null);
  // block body: scrollIntoView returns a Promise in current Chrome, and an effect may only return a cleanup
  useEffect(() => { end.current?.scrollIntoView({ block: "end", behavior: "smooth" }); }, [entries.length]);

  return (
    <section aria-labelledby="conv-h" className="flex min-h-[420px] flex-col rounded-2xl border border-line bg-surface lg:max-h-[calc(100dvh-7rem)]">
      <header className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
        <h2 id="conv-h" className="text-sm font-semibold">Conversation</h2>
        <span className="text-xs text-ink-3">Each line: what Vaani says, with an English gloss for evaluators</span>
      </header>

      <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4" role="log" aria-live="polite" aria-relevant="additions">
        {entries.length === 0 && (
          <div className="m-auto max-w-sm text-center text-sm text-ink-2">
            <p className="font-medium text-ink">No call yet</p>
            <p className="mt-1">Pick a demo caller and press Call Vaani. Answer with the transcript box, the keypad, or (if enabled) your voice.</p>
          </div>
        )}
        {entries.map((e) => (e.kind === "vaani" ? <VaaniLine key={e.key} entry={e} /> : <FarmerLine key={e.key} entry={e} />))}
        {session.state === "ENDED" && entries.length > 0 && (
          <p className="mx-auto rounded-full bg-sunk px-3 py-1 text-xs text-ink-2">
            Call ended{session.callbackPreference === true ? " · callback preference saved (simulated)" : ""}
          </p>
        )}
        <div ref={end} />
      </div>
    </section>
  );
}

function VaaniLine({ entry }: { entry: Extract<Entry, { kind: "vaani" }> }) {
  const m = entry.rendered;
  return (
    <article className="max-w-[85%] self-start rounded-2xl rounded-tl-md bg-sunk px-4 py-3" data-message-id={m.id}>
      <div className="mb-1 flex flex-wrap items-center gap-2 text-[11px] font-medium text-ink-3">
        <span>Vaani · {m.id}</span>
        <span>{LANGUAGE_BY_CODE[m.language].displayName}</span>
        {m.aiPhrased ? (
          <span className="rounded bg-[#E3EAF2] px-1.5 py-0.5 text-steel-ink">AI-worded · unreviewed</span>
        ) : (
          m.reviewStatus === "draft" && m.text && <span className="rounded bg-warn-bg px-1.5 py-0.5 text-warn">draft, awaiting native review</span>
        )}
        {entry.voice ? (
          <span className={`rounded px-1.5 py-0.5 ${entry.voice.state === "spoken" ? "bg-ok-bg text-ok" : entry.voice.state === "preparing" ? "bg-sunk text-ink-2" : "bg-warn-bg text-warn"}`}>
            voice: {entry.voice.name}{entry.voice.state === "preparing" ? " · preparing…" : entry.voice.state === "failed" ? " · failed" : entry.voice.state === "interrupted" ? " · interrupted" : ""}
          </span>
        ) : (
          !m.audioPath && <span className="rounded bg-danger-bg px-1.5 py-0.5 text-danger">VOICE UNAVAILABLE</span>
        )}
      </div>
      {m.text ? (
        <p className="font-odia text-lg leading-relaxed text-ink" lang={LANGUAGE_BY_CODE[m.language].locale} dir="auto">{m.text}</p>
      ) : (
        <p className="text-sm italic text-ink-2">No {LANGUAGE_BY_CODE[m.language].displayName} text for this line: none is written by hand, and AI wording is off or failed. Not replaced with another language.</p>
      )}
      <p className="mt-1 text-sm text-ink-2" lang="en">{m.english}</p>
    </article>
  );
}

function FarmerLine({ entry }: { entry: Extract<Entry, { kind: "farmer" }> }) {
  return (
    <article className="max-w-[85%] self-end rounded-2xl rounded-tr-md bg-ink px-4 py-3 text-cream">
      <div className="mb-1 flex flex-wrap items-center justify-end gap-2 text-[11px] font-medium text-[#A9BDD1]">
        <span>Farmer · {MODE_LABEL[entry.mode]}</span>
        <span>{entry.confidence === null ? "confidence n/a" : `confidence ${entry.confidence.toFixed(2)}`}</span>
      </div>
      <p className={entry.masked ? "tracking-widest" : ""} dir="auto">{entry.text}</p>
      {entry.masked && <p className="mt-1 text-[11px] text-[#A9BDD1]">Code hidden; never stored, logged or sent to AI</p>}
      {entry.understood && (
        <p className="mt-1.5 border-t border-white/15 pt-1.5 text-[12px] text-[#C9D6E2]">
          AI heard{entry.understood.language ? ` (${LANGUAGE_BY_CODE[entry.understood.language].displayName})` : ""}: “{entry.understood.english}” · {entry.understood.intent.replaceAll("_", " ").toLowerCase()}
        </p>
      )}
    </article>
  );
}
