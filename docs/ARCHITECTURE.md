# Vaani --- System architecture

## 1. Architecture goals

Build a small, reliable web prototype around one complete voice journey.
Keep business logic deterministic and isolate speech providers so the
prototype can run in offline demo mode.

### Non-functional goals

-   Demo works without external API credentials.
-   No secret keys are shipped to the browser.
-   Every payment answer is derived from a synthetic record.
-   Language, speech and UI layers can be replaced independently.
-   Errors lead to a recoverable state or a clear end-call message.
-   The system does not claim live government connectivity.

## 2. Recommended stack

  -----------------------------------------------------------------------
  Layer                   Recommendation          Reason
  ----------------------- ----------------------- -----------------------
  Web app                 Next.js App Router +    UI and server endpoints
                          TypeScript              in one project

  UI                      Tailwind CSS +          Fast, consistent
                          component primitives    responsive interface

  Animation               CSS transitions;        Voice and call-state
                          optional Framer Motion  feedback

  State machine           XState or a typed       Explicit, testable
                          reducer                 conversation states

  Validation              Zod                     Validate API input and
                                                  mock records

  Data                    Local JSON for MVP      Predictable, offline
                                                  demo

  Speech adapter          Provider interface      Switch DEMO / BHASHINI
                                                  / browser fallback

  Audio                   WAV/MP3 assets          Repeatable, reviewed
                                                  voice responses

  Tests                   Vitest + Playwright     Unit and end-to-end
                                                  verification

  Hosting                 Any HTTPS-capable Node  Microphone requires a
                          hosting                 secure context
  -----------------------------------------------------------------------

Use a supported current Node LTS release and pin package versions in the
lockfile.

## 3. High-level component diagram

``` mermaid
flowchart LR
  U[Farmer / Demo operator] --> UI[Next.js web interface]
  UI --> SM[Conversation state machine]
  UI --> MIC[Microphone capture]
  MIC --> STT[Speech provider adapter]
  STT --> INT[Transcript normalizer and intent parser]
  INT --> SM
  SM --> AUTH[Demo identity and OTP verifier]
  SM --> PAY[Payment lookup service]
  PAY --> DB[(Synthetic farmer JSON)]
  SM --> MSG[Fixed message catalogue]
  MSG --> TTS[Audio / TTS adapter]
  TTS --> UI
  SM --> LOG[Redacted demo event log]
```

## 4. Runtime modes

### DEMO mode --- mandatory

-   Transcript is entered in the demo panel or selected from sample
    phrases.
-   A deterministic parser maps the text to an intent.
-   OTP is checked against the selected synthetic farmer record.
-   Fixed message IDs and local audio assets are used.
-   No network call is required for the core interaction.

### LIVE_SPEECH mode --- optional

-   Browser captures microphone audio.
-   Audio is sent to the server speech adapter.
-   The server calls the configured speech provider.
-   Provider response is normalised into
    `{ transcript, language, confidence }`.
-   The same intent parser and state machine process the result.
-   If the provider is unavailable, show a clear error and offer DEMO
    transcript or keypad fallback.

Never make browser speech recognition the only route. Browser support
and language availability vary; use it only as an optional adapter.

## 5. Main modules

### Frontend

-   `CallScreen`: page composition and call lifecycle.
-   `PhoneSimulator`: caller selection, keypad, call controls.
-   `ConversationPanel`: transcript and Vaani responses.
-   `DemoControlPanel`: current state, message ID, retry counts and
    sample inputs.
-   `VoiceCapture`: microphone permission and recording state.
-   `AudioPlayer`: plays exact language/message asset.
-   `LanguagePicker`: user-selected language and voice variant.

### Domain layer

-   `conversationMachine`: allowed states and transitions.
-   `intentParser`: deterministic intent detection.
-   `digitNormalizer`: maps spoken digit forms to digits.
-   `otpService`: demo OTP challenge and verification.
-   `paymentService`: reads mock records only.
-   `messageResolver`: maps statuses to fixed message IDs.
-   `callbackService`: records a simulated callback preference.

### Infrastructure layer

-   `SpeechProvider`: interface for ASR.
-   `SpeechSynthesisProvider`: interface for TTS.
-   `AudioAssetProvider`: local asset resolver.
-   `FarmerRepository`: JSON-backed repository.
-   `EventLogger`: redacted local demo events.

## 6. Conversation state machine

States:
`IDLE → CALLING → GREETING → AWAITING_INTENT → OTP_REQUESTED → OTP_CAPTURED → OTP_CONFIRMATION → PAYMENT_LOOKUP → RESULT_PM → RESULT_STATE → CALLBACK_OFFER → GOODBYE → ENDED`

Exceptional states: `RETRY_INPUT`, `KEYPAD_FALLBACK`, `OUT_OF_SCOPE`,
`DATA_UNAVAILABLE`, `CALL_FAILED`.

All state transitions must be explicit. Do not infer the next state from
UI visibility.

## 7. Data flow

1.  User selects a synthetic profile.
2.  `startCall()` creates a new session with a random non-sensitive
    session ID.
3.  Greeting message is resolved from the selected language pack.
4.  Input arrives from transcript box, keypad or speech adapter.
5.  Intent parser returns an intent and confidence.
6.  State machine validates whether that intent is allowed in the
    current state.
7.  OTP is verified against the synthetic record.
8.  Payment service returns the two scheme statuses.
9.  Message resolver maps each status to a fixed message ID.
10. UI displays text and plays the exact language-specific asset if
    available.
11. Session ends; no sensitive transcript is persisted by default.

## 8. Suggested project structure

``` text
src/
  app/
    page.tsx
    layout.tsx
    api/
      speech/transcribe/route.ts
      demo/session/route.ts
      demo/payment-status/route.ts
  components/
    phone-simulator/
    conversation/
    demo-panel/
    language-picker/
    shared/
  domain/
    conversation/
    intents/
    payments/
    otp/
    messages/
  providers/
    speech/
    tts/
    audio/
  repositories/
    farmer-repository.ts
  data/
    farmers.demo.json
    messages/
    languages/
  lib/
    validation/
    logging/
  types/
tests/
  unit/
  e2e/
public/
  audio/
docs/
```

## 9. API boundary

Keep provider credentials server-side. Next.js Route Handlers can
provide the server boundary for speech requests and demo operations.
Validate all incoming payloads. The browser must never call a provider
with a private inference key.

## 10. Deployment

-   Deploy to an HTTPS environment.
-   Configure `SPEECH_PROVIDER=demo` by default.
-   Keep live credentials in host-managed environment secrets.
-   Disable live provider mode until credentials and language models are
    tested.
-   Use synthetic records in deployed demos.
-   Add a visible "Demo data --- not a government service" label.

## 11. Architecture acceptance checks

-   DEMO mode completes without network access.
-   Payment lookup is deterministic.
-   Same profile and same input always produce the same result.
-   Unsupported language or missing audio never silently falls back to
    another language.
-   Provider failure never changes payment data or fabricates an answer.
-   No secret is present in browser bundles or Git history.
