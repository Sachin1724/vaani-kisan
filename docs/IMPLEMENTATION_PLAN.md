# Implementation plan

## Delivery strategy

Build the deterministic end-to-end flow first. Add real speech only
after the demo can complete using typed transcripts. This avoids
spending the project timeline debugging language APIs before the product
journey exists.

## Phase 0 --- Repository and setup

Tasks: - Create Next.js App Router project with TypeScript. - Add
Tailwind CSS, linting and formatting. - Add Zod, test framework and
state-machine approach. - Create the documented folder structure. - Add
`.env.example`. - Add README and visible demo disclaimer.

Exit criteria: - App starts locally. - Lint and typecheck pass. - No
credentials are committed.

## Phase 1 --- Domain logic

Tasks: - Define farmer, payment, message and session types. - Create
five synthetic profiles covering all statuses. - Implement intent
parser. - Implement spoken digit normaliser for selected languages. -
Implement OTP confirmation logic. - Implement payment status-to-message
mapping. - Implement conversation state machine.

Exit criteria: - Unit tests cover every status and every transition. -
Same input and fixture always return the same result.

## Phase 2 --- Core UI

Tasks: - Build three-column responsive layout. - Build phone simulator
and call controls. - Build conversation transcript panel. - Build demo
inspector. - Connect UI events to state machine. - Add sample transcript
shortcuts.

Exit criteria: - Full call can be completed without microphone access. -
All state changes are visible. - Reset returns to a clean state.

## Phase 3 --- Fixed messages and audio

Tasks: - Add message catalogue for the chosen demo languages. - Have
native speakers review translations. - Record or generate approved voice
assets. - Add audio manifest and player. - Handle missing audio
explicitly.

Exit criteria: - Every result message has reviewed text. - Missing audio
never plays an unrelated asset. - Replay works.

## Phase 4 --- Speech input

Tasks: - Add microphone permission flow. - Implement
`SpeechToTextProvider`. - Keep `DemoTranscriptProvider` as fallback. -
Test selected languages with real speakers and rural-style noise
samples. - Add low-confidence and recognition-failure handling.

Exit criteria: - Live speech works for the languages actually
validated. - Unsupported language or provider failure falls back
honestly to demo text/keypad. - No unsupported language is advertised as
working.

## Phase 5 --- Quality and demo polish

Tasks: - Run all acceptance tests. - Test keyboard and mobile layouts. -
Verify all audio files and translations. - Add loading, error and empty
states. - Prepare sample farmer profiles. - Record demo and deploy HTTPS
preview.

Exit criteria: - Three-minute demo completes without manual code
changes. - No real personal data or secrets in the repository. - README
explains setup and limitations.

## Suggested 5-day schedule

  Day   Focus                     Output
  ----- ------------------------- -------------------------------------
  1     Setup + domain logic      Types, fixtures, state machine
  2     UI                        Phone, conversation and inspector
  3     Full deterministic flow   OTP, payment result, callback
  4     Language + audio          Reviewed message packs and playback
  5     Testing + submission      Stable demo, README, video

If speech provider onboarding or credentials are delayed, do not block
the demo. Use transcript mode and record that live speech is an
integration limitation.
