# Vaani Kisan

**Ask by voice whether your Kisan money arrived, in your own language.**

A farmer in Odisha calls Vaani and asks in Odia: "ମୋ କିଷାନ ଟଙ୍କା ଆସିଲା କି?" ("Did my Kisan money come?"). Vaani checks a one-time code, then says whether the PM-KISAN or CM-KISAN instalment was paid. If it wasn't, Vaani says why and what to take to which office. No app to install, no form, no reading needed.

**Demo data only.** Every farmer, phone number, code and payment here is synthetic. This is not a government service.

## Run it (no keys needed)

```bash
npm install
npm run dev          # open http://localhost:3000
```

Or with Docker: `docker compose up --build`, then open http://localhost:3000. Optional keys are read from `.env.local` (see `.env.example`).

Production build: `npm run build && npm start`. It works offline: the call logic runs in the browser and Vaani's voice comes from the bundled voice pack in `public/voice/`.

## Try a call

1. Press **Call Vaani**. Vaani greets you (turn your sound on).
2. Tap **Ask about payment**, or type what a farmer would say in the box.
3. Tap **Say the demo code** (or key in the code from the table), then **Yes**.
4. Vaani reads the result for each scheme, then offers a callback.

| Caller | PM-KISAN | CM-KISAN | Demo code |
|---|---|---|---|
| Demo Farmer A · TEST-0001 | eKYC pending | paid ₹2,000 | 4729 |
| Demo Farmer B · TEST-0002 | paid ₹2,000 | not released | 3816 |
| Demo Farmer C · TEST-0003 | land record pending | none | 5092 |
| Demo Farmer D · TEST-0004 | Aadhaar–bank link pending | eKYC pending | 6640 |
| Demo Farmer E · TEST-0005 | not released | none | 1357 |
| Unregistered · TEST-0000 | no record | none | none |

Things to break on purpose:
- **Noisy line** (inspector): two unclear answers, then the keypad is offered.
- **Payment data unavailable**: Vaani says so and never guesses.
- **Wrong code twice**: the call ends without revealing anything.
- **Stay silent**: Vaani repeats once, then says goodbye.
- **Off-topic question**: Vaani says what it can help with.

## What's inside

- **A fixed, reviewed message set.** Every payment status maps to one fixed sentence. Amounts and dates come only from the record (ADR-001), so nothing is invented.
- **A state machine** (`src/domain/conversation/machine.ts`) is the only thing that moves a call forward. The same input always gives the same result, and you can't reach a payment result without the code.
- **Understanding:** keywords in 14 Indian languages, in their own scripts and romanised, decide first. Optional cloud AI is asked only about words they can't explain (ADR-013).
- **Spoken form:** amounts, dates and codes are turned into words before speaking, so "₹୨,୦୦୦" is read as "ଦୁଇ ହଜାର ଟଙ୍କା" (ADR-012).
- **Privacy:** codes are masked on screen, redacted from the event log and never sent to any AI. Nothing is stored.

## Optional extras

| Extra | How | What it adds |
|---|---|---|
| Any-language replies | `GEMINI_API_KEY=...` in `.env.local` (see `.env.example`) | Callers can use words outside the keyword lists, and Vaani words its lines in 12 more languages. AI wording is labelled unreviewed. |
| Live speech | Run the Vaani on-device speech service, then turn on **Live speech** | Hold the talk button and speak. Recognition runs on the machine. |

Without them, everything above still works.

## Check

```bash
npm test             # unit tests and the 18 TEST_PLAN scenarios
npm run typecheck
npm run lint
npx tsx scripts/check-voice-pack.mts http://localhost:3000   # every line of a demo call has a clip
```

## Language status

- **Odia (standard):** all 19 lines written; native-speaker review pending. Voice pack covers every demo line.
- **Hindi and English (India):** all 19 lines written, with spoken numbers; review pending. Voice pack covers every demo line.
- **Sambalpuri:** no hand-written text yet (ADR-007). With a Gemini key the lines are AI-worded and labelled; otherwise the app says the text is unavailable instead of falling back to standard Odia.
- **10 more languages:** AI-worded at run time when a key is set.

## Our own models and Vaani Studio

Vaani is built on our own work, not only on third-party services:

- **Our own speech and language models** for **Indian English** and **Odia**, including Odia dialects (for example Sambalpuri; see Language status).
- **Vaani Studio**, our own voice studio, where Odia voices are recorded, cloned and saved. The app speaks through it when it is running (`VAANI_STUDIO_URL`), and the bundled voice pack in `public/voice/` was made with it.

**Non-commercial use only.** The models, the voices and the voice pack are for research, education and non-commercial demos. Do not use them in a commercial product or service. The MIT licence below covers the source code only.

## Docs

The specification is in [`docs/`](docs/): start with `PRODUCT_BRIEF.md` and `DEMO_SCRIPT.md`. Decisions that change the spec are in `docs/DECISIONS.md`.

```
src/domain/conversation/   state machine
src/domain/intents/        keyword intents, spoken-digit normaliser
src/domain/messages/       message catalogue, spoken form
src/data/                  synthetic farmers, language packs, number words
src/app/api/               API routes (docs/API_CONTRACTS.md)
src/components/            phone, conversation, demo inspector
public/voice/              voice pack
```

## Licence

Code: MIT, see [`LICENSE`](LICENSE). Models, voices and voice pack: non-commercial use only (see above).
