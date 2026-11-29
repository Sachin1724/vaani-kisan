# Architecture decisions

## ADR-001 --- Deterministic payment responses

**Decision:** Payment messages are selected from a fixed message
catalogue based on a typed payment status.

**Reason:** Incorrect financial information could cause real harm.
Generative AI must not invent whether a payment was credited or why it
is pending.

**Consequence:** The message catalogue needs human review and explicit
coverage for every supported status.

## ADR-002 --- Demo mode is the guaranteed path

**Decision:** The prototype must work using typed transcripts and
synthetic records without network access.

**Reason:** Speech provider access, browser support, API credentials and
language quality may vary.

**Consequence:** Live speech is optional and isolated behind an adapter.

## ADR-003 --- Start with a small validated language set

**Decision:** Configure a small number of demo languages with reviewed
translations and recordings. Expand only after testing.

**Reason:** A language selector alone does not provide genuine
accessibility. Speech recognition and TTS quality must be validated.

**Consequence:** The product is architected for many languages, but the
prototype must clearly label which ones are tested.

## ADR-004 --- No real government integration in the prototype

**Decision:** Use synthetic JSON records.

**Reason:** Real beneficiary data access requires authorisation, privacy
safeguards and integration agreements.

**Consequence:** All results are clearly labelled as simulated.

## ADR-005 --- Server-side speech credentials

**Decision:** Any third-party speech provider is called through a
server-side adapter.

**Reason:** Private API credentials must not be exposed in browser code.

**Consequence:** Live speech requests pass through a Next.js Route
Handler or a separate backend.

## ADR-006 --- No real callback in MVP

**Decision:** Store a simulated callback preference only.

**Reason:** Actual callback delivery requires telephony infrastructure,
consent, scheduling and operational monitoring.

**Consequence:** Demo copy must say "callback preference saved" rather
than claiming that a real call is scheduled.

## ADR-007 --- Odia and Sambalpuri instead of Hindi, Odia and Bengali

**Decision:** The prototype ships two language packs: standard Odia
(`or`) and Sambalpuri/Kosli (`or-sambalpuri`). Hindi and Bengali are not
configured.

**Reason:** The pitch targets Odia-speaking farmers in western Odisha,
where Sambalpuri is the everyday language and standard Odia prompts are
often only half understood. Two packs done carefully fit ADR-003 better
than three done thinly.

**Consequence:** Both packs are `draft`. The Odia lines were written by
the development team and need native review. The Sambalpuri pack has no
text yet: every line is `null` until a native speaker writes it, and the
UI shows "no reviewed text in this language yet" rather than falling
back to standard Odia. No audio is recorded for either pack, so every
message shows VOICE UNAVAILABLE.

## ADR-008 --- M19: ending after repeated recognition failure

**Decision:** Add message M19 ("Sorry, I still can't hear you. Please
call again from a quieter place.") to the catalogue.

**Reason:** USER_FLOWS requires the call to end safely after a third
recognition failure, but M01-M18 have no message for it. M14 (goodbye)
alone would not tell the farmer why the call ended.

**Consequence:** The catalogue has 19 fixed messages. Failure counting:
first unclear input plays M11, the second plays M11 + M12 and turns on
the keypad, the third plays M19 and ends the call. Typed transcripts
carry no confidence (`null`) and are never treated as low-confidence
unless the "noisy line" toggle is on.

## ADR-009 --- Record values are rendered, never recorded

**Decision:** Messages with record values (M03 digits, M04 amount, date
and bank) are rendered from the record at display time, in Odia numerals
with Odia month names written out in code.

**Reason:** Browsers ship no Odia month names for `Intl`, and silently
fall back to English. A fixed recording cannot carry a per-farmer amount.

**Consequence:** These messages never play a recorded clip; they need
segmented audio (fixed sentence parts plus number and month clips) before
they can be voiced.

## ADR-010 --- AI understanding and wording, facts stay deterministic

**Decision:** With `GEMINI_API_KEY` set, Gemini (1) classifies what the
caller said, in any of 14 configured languages, into the same fixed
intents, and (2) words the 19 fixed messages in the caller's language.
The state machine, the payment record and the message IDs are unchanged.

**Reason:** Farmers speak many languages and dialects; keyword lists only
cover a few. ADR-001 still holds: the AI never decides a payment result.

**Consequence:**
- AI wording is accepted only if it keeps exactly the English line's
  `{placeholders}`, the `[[ ]]` bank clause and its digits
  (`validTemplate`). Amounts, dates and codes are filled in locally, so
  the AI never sees a record value.
- Text at the code steps, and any text with 3+ digits, is never sent.
- Hand-written Odia always wins over AI wording. AI lines are labelled
  "AI-worded · unreviewed".
- If the AI fails, the keyword parser decides and the line shows as
  unavailable with its English meaning.

## ADR-011 --- Vaani speaks in a saved voice

**Decision:** Every line is spoken in one saved voice. The repo ships a
voice pack (`public/voice/`) with a clip for every line a demo call can
say in Odia. On a machine running the Vaani voice service, any other
line (another language, a wrong code read back) is made on demand.

**Reason:** A voice line has to work for evaluators with no setup and
no keys, and recorded clips exist for no language yet.

**Consequence:**
- Clips are named by a hash of the spoken text; the app finds them
  without a server (works on static hosting).
- The pack voice belongs to the team (consented). Clips are regenerated
  with `npx tsx scripts/make-voice-pack.mts` and checked with
  `npx tsx scripts/check-voice-pack.mts`.
- Lines without a clip show "VOICE UNAVAILABLE" and stay readable.

## ADR-012 --- The voice reads a spoken form of each line

**Decision:** The voice gets a separate spoken version of each line.
Amounts, dates, codes, account digits and any digit in the text are
written as words in the caller's language, ₹ becomes the rupee word, and
hyphens in acronyms become spaces. The screen keeps the written form.

**Reason:** Speech models read "₹୨,୦୦୦ ୧୪ ଅକ୍ଟୋବର ୨୦୨୬" badly and
"ଦୁଇ ହଜାର ଟଙ୍କା ଚଉଦ ଅକ୍ଟୋବର ଦୁଇ ହଜାର ଛବିଶ" well. A cloned voice also
needs the exact transcript of its reference clip, or every line comes
out stretched and garbled.

**Consequence:**
- Odia number words are in `src/data/languages/numbers.or.json`
  (machine-made; needs review by an Odia speaker).
- Check: an Odia speech recogniser heard the payment line word for word.

## ADR-013 --- Own tools first, cloud AI last

**Decision:**
- **Understanding:** keywords in all 14 languages (own script and
  romanised) decide first. The language comes from the script, or from a
  language name the caller says. Gemini is asked only about words the
  keywords cannot explain.
- **Speech recognition:** on-device recognisers when the Vaani speech
  service runs (IndicConformer for Odia, Indian-accent Whisper-small for
  other languages). Audio does not leave the machine.

**Reason:** Calling a cloud model on every turn costs money and about
4 s a turn, and sends caller words out. Most turns are short answers
("ହଁ", "नहीं", "ஆமாம்") that rules handle instantly.

**Consequence:**
- In the live test every turn of an Odia call was handled without
  Gemini.
- A small local LLM was tried as a middle step and rejected: 3 of 12
  test answers right.
- Without the speech service the app still works: typed transcript and
  keypad.

## ADR-014 --- Open questions are answered from the internet, hands-free listening

**Decision:**
- **Open answers:** when Vaani is waiting to hear what the caller wants
  (`AWAITING_INTENT`) and the caller asks something outside the payment
  check, `/api/ai/answer` asks Gemini (with Google Search) for two short
  spoken sentences in the caller's language. The state machine is not
  involved and the call stays in the same state.
- **Not sent:** only the question text goes out. Questions containing
  3 or more digits are refused, and no farmer record, code or phone
  number is ever included. Answers never say whether the caller's own
  payment arrived.
- **No search quota (429):** the answer falls back to general knowledge
  and the model is told to decline anything live (weather, prices, news).
- **Hands-free:** with Live speech on, Vaani listens by itself after it
  finishes speaking. A 1.2 s pause ends the turn; 8 s of silence counts
  as the existing `SILENCE` event.

**Reason:** The caller must be able to talk without touching the screen,
and a farmer asking something else should get an answer, not "I can only
help with Kisan payments".

**Consequence:**
- Open answers are AI-worded and unreviewed, an exception to the fixed
  reviewed message set (ADR-001). They are labelled "AI, unreviewed" on
  screen, never recorded as clips and never cached.
- Without `GEMINI_API_KEY` or Live speech, behaviour is unchanged: the
  fixed "can only help with Kisan payments" line.
- No barge-in: the microphone is off while Vaani speaks.
