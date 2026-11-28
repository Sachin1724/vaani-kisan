import { parseIntent } from "@/domain/intents/intentParser";
import { normaliseDigits } from "@/domain/intents/digitNormalizer";
import { checkOtp } from "@/domain/otp/otpService";
import { BENEFICIARY_NOT_FOUND, PaymentDataUnavailable, resultUtterance, type PaymentLookup } from "@/domain/payments/paymentService";
import type { FarmerRepository } from "@/repositories/farmer-repository";
import type { ConversationState, InputMode, Intent, LanguageCode, MessageId, PaymentResult, Utterance } from "@/types";

// The conversation state machine (docs/USER_FLOWS.md). Pure: same session + same event + same
// fixtures always give the same result. Only this function advances the conversation; the UI only
// dispatches events and shows what comes back.

export type LogEntry = {
  seq: number;
  event: string;
  from: ConversationState;
  to: ConversationState;
  messages: MessageId[];
  note?: string; // never contains OTP digits
};

export type Session = {
  id: string;
  demoPhone: string;
  language: LanguageCode;
  state: ConversationState;
  otpBuffer: string; // keypad digits typed so far; never logged
  pendingDigits: string | null; // code read back, awaiting YES/NO; never logged
  otpAttempts: number;
  failures: number; // unclear inputs in a row at the current step
  silences: number;
  keypadEnabled: boolean;
  currentPrompt: Utterance[]; // what "repeat" and a language change replay
  results: { national: PaymentResult; state?: PaymentResult } | null;
  callbackPreference: boolean | null; // simulated only (ADR-006)
  lastIntent: Intent | null;
  log: LogEntry[];
};

export type MachineEvent =
  | { type: "START_CALL" }
  | { type: "CONNECTED" }
  // intent/language: set when an AI understood the words (any language); otherwise keyword matching
  | { type: "INPUT"; text: string; mode: InputMode; confidence: number | null; intent?: Intent; language?: LanguageCode }
  | { type: "KEY"; key: string }
  | { type: "SILENCE" }
  | { type: "CONTINUE" } // the current result message has been played or shown
  | { type: "SET_LANGUAGE"; language: LanguageCode }
  | { type: "END_CALL" };

export type MachineDeps = {
  repo: FarmerRepository;
  payments: PaymentLookup;
  confidenceThreshold: number; // provider-specific; typed transcripts carry no confidence
};

export type Step = { session: Session; say: Utterance[]; via?: ConversationState }; // via: exceptional state passed through

export const MAX_UNCLEAR = 3;
export const MAX_SILENCES = 2;

const INPUT_STATES: ConversationState[] = ["AWAITING_INTENT", "OTP_REQUESTED", "OTP_CAPTURED", "OTP_CONFIRMATION", "CALLBACK_OFFER"];
const RESULT_STATES: ConversationState[] = ["RESULT_NATIONAL", "RESULT_STATE"];
const isActive = (s: ConversationState) => s !== "IDLE" && s !== "ENDED";

export function createSession(demoPhone: string, language: LanguageCode, id: string): Session {
  return {
    id,
    demoPhone,
    language,
    state: "IDLE",
    otpBuffer: "",
    pendingDigits: null,
    otpAttempts: 0,
    failures: 0,
    silences: 0,
    keypadEnabled: false,
    currentPrompt: [],
    results: null,
    callbackPreference: null,
    lastIntent: null,
    log: [],
  };
}

const say = (messageId: MessageId, params?: Record<string, string>): Utterance => ({ messageId, params });

export function reduce(session: Session, event: MachineEvent, deps: MachineDeps): Step {
  const step = transition(session, event, deps);
  if (step === null) return { session, say: [] }; // event not allowed here: ignored, nothing changes
  const next = step.session;
  const entry: LogEntry = {
    seq: session.log.length + 1,
    event: describe(event, session.state),
    from: session.state,
    to: next.state,
    messages: step.say.map((u) => u.messageId),
    ...(step.via ? { note: `via ${step.via}` } : {}),
  };
  return { session: { ...next, log: [...session.log, entry] }, say: step.say, via: step.via };
}

function describe(event: MachineEvent, state: ConversationState): string {
  if (event.type === "INPUT") {
    const otpStep = state === "OTP_REQUESTED" || state === "OTP_CAPTURED";
    const conf = event.confidence === null ? "" : ` conf ${event.confidence.toFixed(2)}`;
    return otpStep ? `INPUT ${event.mode} (code redacted)${conf}` : `INPUT ${event.mode} "${event.text.slice(0, 60)}"${conf}`;
  }
  if (event.type === "KEY") return state === "OTP_REQUESTED" || state === "OTP_CAPTURED" ? "KEY (digit redacted)" : `KEY ${event.key}`;
  if (event.type === "SET_LANGUAGE") return `SET_LANGUAGE ${event.language}`;
  return event.type;
}

function transition(s: Session, event: MachineEvent, deps: MachineDeps): Step | null {
  switch (event.type) {
    case "START_CALL":
      return s.state === "IDLE" ? { session: { ...s, state: "CALLING" }, say: [] } : null;

    case "CONNECTED":
      if (s.state !== "CALLING") return null;
      return prompt({ ...s, state: "AWAITING_INTENT" }, [say("M01")]);

    case "END_CALL":
      return isActive(s.state) ? { session: { ...s, state: "ENDED", otpBuffer: "", pendingDigits: null }, say: [] } : null;

    case "SET_LANGUAGE":
      if (event.language === s.language) return null;
      // replay what was just said, in the new language; IDLE/ENDED just remember the choice
      return { session: { ...s, language: event.language }, say: isActive(s.state) ? s.currentPrompt : [] };

    case "SILENCE":
      if (!INPUT_STATES.includes(s.state)) return null;
      if (s.silences + 1 < MAX_SILENCES) return { session: { ...s, silences: s.silences + 1 }, say: s.currentPrompt };
      return end(s, [say("M14")]);

    case "CONTINUE":
      if (s.state === "RESULT_NATIONAL" && s.results?.state) {
        return prompt({ ...s, state: "RESULT_STATE" }, [resultUtterance(s.results.state)]);
      }
      if (RESULT_STATES.includes(s.state)) return prompt({ ...s, state: "CALLBACK_OFFER" }, [say("M10")]);
      return null;

    case "KEY":
      return onKey(s, event.key, deps);

    case "INPUT":
      return onInput(s, event, deps);
  }
}

// A new prompt: progress was made, so the unclear/silence counters start over.
function prompt(s: Session, utterances: Utterance[]): Step {
  return { session: { ...s, currentPrompt: utterances, failures: 0, silences: 0 }, say: utterances };
}

// CALL_FAILED and DATA_UNAVAILABLE are passed through on the way to ENDED and noted in the log
function end(s: Session, utterances: Utterance[], via?: ConversationState): Step {
  return { session: { ...s, state: "ENDED", otpBuffer: "", pendingDigits: null }, say: utterances, via };
}

function unclear(s: Session): Step {
  const failures = s.failures + 1;
  if (failures >= MAX_UNCLEAR) return end(s, [say("M19")], "CALL_FAILED");
  if (failures === MAX_UNCLEAR - 1) {
    return { session: { ...s, failures, keypadEnabled: true }, say: [say("M11"), say("M12")] };
  }
  return { session: { ...s, failures }, say: [say("M11")] };
}

function onInput(s: Session, event: Extract<MachineEvent, { type: "INPUT" }>, deps: MachineDeps): Step | null {
  if (!INPUT_STATES.includes(s.state) && !RESULT_STATES.includes(s.state)) return null;
  // A low-confidence transcript is never acted on (docs/VOICE_AND_LANGUAGE.md §6)
  if (event.confidence !== null && event.confidence < deps.confidenceThreshold) {
    return RESULT_STATES.includes(s.state) ? null : unclear(s);
  }
  const intent = event.intent ?? parseIntent(event.text).intent;
  // the caller spoke another language: answer in it from now on
  const withIntent = { ...s, lastIntent: intent, language: event.language ?? s.language };

  if (intent === "REPEAT") return { session: withIntent, say: s.currentPrompt };
  if (intent === "CHANGE_LANGUAGE") {
    // "speak Hindi" names the language; a bare "change language" toggles Odia and Sambalpuri
    const language: LanguageCode = event.language && event.language !== s.language ? event.language : s.language === "or" ? "or-sambalpuri" : "or";
    return { session: { ...withIntent, language }, say: s.currentPrompt };
  }
  if (RESULT_STATES.includes(s.state)) return null; // results advance by CONTINUE only

  switch (s.state) {
    case "AWAITING_INTENT":
      if (intent === "CHECK_PAYMENT_STATUS") return askForCode(withIntent, deps);
      if (intent === "OUT_OF_SCOPE") return prompt(withIntent, [say("M13")]);
      return unclear(withIntent);

    case "OTP_REQUESTED":
    case "OTP_CAPTURED": {
      const digits = normaliseDigits(event.text);
      return digits.ok ? readBack(withIntent, digits.digits) : unclear(withIntent);
    }

    case "OTP_CONFIRMATION":
      if (intent === "YES") return verify(withIntent, deps);
      if (intent === "NO") return prompt({ ...withIntent, state: "OTP_REQUESTED", pendingDigits: null, otpBuffer: "" }, [say("M02")]);
      return unclear(withIntent);

    case "CALLBACK_OFFER":
      if (intent === "YES") return end({ ...withIntent, callbackPreference: true }, [say("M18"), say("M14")]);
      if (intent === "NO") return end({ ...withIntent, callbackPreference: false }, [say("M14")]);
      return unclear(withIntent);
  }
  return null;
}

function onKey(s: Session, key: string, deps: MachineDeps): Step | null {
  if (!INPUT_STATES.includes(s.state) && !RESULT_STATES.includes(s.state)) return null;
  if (key === "*") return { session: s, say: s.currentPrompt }; // repeat
  if (RESULT_STATES.includes(s.state)) return null;

  if (s.state === "OTP_REQUESTED" || s.state === "OTP_CAPTURED") {
    if (key === "#") return { session: { ...s, otpBuffer: "", state: "OTP_REQUESTED" }, say: [] }; // clear
    if (!/^\d$/.test(key)) return null;
    const otpBuffer = s.otpBuffer + key;
    if (otpBuffer.length < 4) return { session: { ...s, otpBuffer, state: "OTP_CAPTURED" }, say: [] };
    return readBack({ ...s, otpBuffer: "" }, otpBuffer);
  }
  // elsewhere the keypad answers the question being asked: 1 = yes, 2 = no (M12)
  if (key === "1" && s.state === "AWAITING_INTENT") return askForCode(s, deps);
  if (key === "1" && s.state === "OTP_CONFIRMATION") return verify(s, deps);
  if (key === "2" && s.state === "OTP_CONFIRMATION") return prompt({ ...s, state: "OTP_REQUESTED", pendingDigits: null }, [say("M02")]);
  if (key === "1" && s.state === "CALLBACK_OFFER") return end({ ...s, callbackPreference: true }, [say("M18"), say("M14")]);
  if (key === "2" && s.state === "CALLBACK_OFFER") return end({ ...s, callbackPreference: false }, [say("M14")]);
  return null;
}

function askForCode(s: Session, deps: MachineDeps): Step {
  if (!deps.repo.findByPhone(s.demoPhone)) return end(s, [say(BENEFICIARY_NOT_FOUND), say("M14")]);
  return prompt({ ...s, state: "OTP_REQUESTED", otpBuffer: "", pendingDigits: null }, [say("M02")]);
}

// OTP digits are always read back before use (they are the sensitive value here)
function readBack(s: Session, digits: string): Step {
  return prompt({ ...s, state: "OTP_CONFIRMATION", pendingDigits: digits }, [say("M03", { digits })]);
}

function verify(s: Session, deps: MachineDeps): Step {
  const farmer = deps.repo.findByPhone(s.demoPhone);
  if (!farmer || s.pendingDigits === null) return end(s, [say(BENEFICIARY_NOT_FOUND), say("M14")]);
  const check = checkOtp(farmer, s.pendingDigits, s.otpAttempts);
  if (!check.verified) {
    const attempted = { ...s, otpAttempts: s.otpAttempts + 1, pendingDigits: null, otpBuffer: "" };
    if (check.attemptsLeft === 0) return end(attempted, [say("M17")], "CALL_FAILED");
    return prompt({ ...attempted, state: "OTP_REQUESTED" }, [say("M16")]);
  }
  const looking = { ...s, state: "PAYMENT_LOOKUP" as ConversationState, pendingDigits: null };
  try {
    const results = deps.payments.lookup(farmer);
    return prompt({ ...looking, state: "RESULT_NATIONAL", results }, [resultUtterance(results.national)]);
  } catch (err) {
    if (err instanceof PaymentDataUnavailable) return end(looking, [say("M15"), say("M14")], "DATA_UNAVAILABLE");
    throw err;
  }
}
