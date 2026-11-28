# Vaani --- Voice-first farmer assistance

**Project type:** Hackathon / evaluation prototype\
**Theme:** Public infrastructure and civic services\
**MVP:** One end-to-end voice interaction for checking a farmer's
government payment status\
**Status:** Prototype specification; not a live government service

## What Vaani does

Vaani lets a farmer ask, by voice, whether a government agricultural
payment has arrived. It verifies a demo identity, looks up a synthetic
beneficiary record, and speaks a fixed, reviewed explanation in the
selected language.

The product is designed for people who may have difficulty reading,
typing, using captcha, navigating portals, or understanding formal
government terminology.

## The MVP promise

A user can:

1.  Select a synthetic farmer profile.
2.  Start a simulated call.
3.  Speak or type a sample utterance.
4.  Confirm a simulated OTP.
5.  Hear or read a payment result.
6.  Understand the next action if the payment is pending.
7.  Complete the call and see the full transcript.

The demo must work without paid APIs or live government credentials.

## Documentation map

  -----------------------------------------------------------------------
  File                                Purpose
  ----------------------------------- -----------------------------------
  `PRODUCT_BRIEF.md`                  Problem, users, value proposition
                                      and scope

  `ARCHITECTURE.md`                   System design, components, data
                                      flow and deployment

  `USER_FLOWS.md`                     End-to-end interaction and state
                                      transitions

  `VOICE_AND_LANGUAGE.md`             Language strategy, speech handling
                                      and accessibility

  `DATA_MODEL.md`                     Synthetic data structures and
                                      message catalogue

  `API_CONTRACTS.md`                  Internal API contracts and provider
                                      adapters

  `UI_UX_SPEC.md`                     Screens, components and visual
                                      behaviour

  `IMPLEMENTATION_PLAN.md`            Build phases, tasks and milestones

  `TEST_PLAN.md`                      Acceptance tests and quality gates

  `PRIVACY_AND_RISKS.md`              Security, privacy, limitations and
                                      mitigations

  `DEMO_SCRIPT.md`                    Three-minute demo walkthrough

  `DECISIONS.md`                      Key architecture decisions and
                                      trade-offs
  -----------------------------------------------------------------------

## Quick start for developers

1.  Read `PRODUCT_BRIEF.md` and `ARCHITECTURE.md`.
2.  Implement the deterministic mock flow before integrating speech
    services.
3.  Use `DEMO` speech mode as the guaranteed path.
4.  Add one live speech provider behind the adapter interface only after
    the core flow works.
5.  Use synthetic data only. Never enter real farmer personal data or
    real OTPs.
6.  Run all cases in `TEST_PLAN.md` before recording the demo.

## Important boundaries

-   Vaani is an information assistant, not a payment processor.
-   The prototype does not connect to PM-KISAN, CM-KISAN, banks,
    Aadhaar, NPCI or state government databases.
-   Payment results are synthetic demo records.
-   Do not imply that Vaani can release, approve, correct or guarantee a
    payment.
-   National rollout requires authorised data access, legal review,
    security testing, language validation and operational support.

## Recommended first demo languages

Start with **Hindi, Odia and Bengali** as configurable demonstration
languages, provided reviewed text and voice assets are available. This
is a prototype choice, not a claim that these are the only important
languages. Add more languages through language packs after testing with
native speakers.

## External technical references

-   BHASHINI developer portal:
    https://bhashini-developer-portal.bhashini.co.in/docs/get-started
-   BHASHINI ASR quickstart:
    https://bhashini-developer-portal.bhashini.co.in/docs/developer-guide/asr/quickstart
-   BHASHINI TTS quickstart:
    https://bhashini-developer-portal.bhashini.co.in/docs/developer-guide/tts/quickstart
-   Next.js Route Handlers:
    https://nextjs.org/docs/app/getting-started/route-handlers
-   MDN SpeechRecognition:
    https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition
