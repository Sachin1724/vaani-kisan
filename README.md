<div align="center">

# Vaani Kisan · ବାଣୀ

**A farmer calls, asks in Odia whether the Kisan money arrived, and hears the answer. No app, no form, no reading.**

[![Next.js](https://img.shields.io/badge/Next.js-16-000?logo=nextdotjs&logoColor=fff)](https://nextjs.org)
[![Docker](https://img.shields.io/badge/Docker-compose-2496ED?logo=docker&logoColor=fff)](#run-it)
[![Code: MIT](https://img.shields.io/badge/code-MIT-2F6B4F)](LICENSE)
[![Models: non-commercial](https://img.shields.io/badge/models%20%26%20voices-non--commercial-B3261E)](#our-own-models-and-vaani-studio)
[![Demo data only](https://img.shields.io/badge/data-synthetic-8A5A10)](#try-a-call)

<br>

<img src="docs/images/call.jpg" alt="Vaani Kisan: a demo call in Odia, with the keypad on the left and the conversation in the middle" width="900">

</div>

<br>

A farmer in Odisha calls Vaani and asks: *"ମୋ କିଷାନ ଟଙ୍କା ଆସିଲା କି?"* ("Did my Kisan money come?"). Vaani checks a one-time code, then says whether the PM-KISAN or CM-KISAN instalment was paid. If it wasn't, Vaani says why and what to take to which office.

> **Demo data only.** Every farmer, phone number, code and payment here is synthetic. This is not a government service.

## Why it is built this way

- **Hands-free.** Vaani speaks, then listens by itself. The caller never touches the screen.
- **Nothing invented.** Every payment status maps to one fixed, reviewed sentence. Amounts and dates come only from the record.
- **Their own language.** Odia first, with Hindi, English (India) and 11 more languages understood.
- **Private.** Codes are masked on screen, left out of the event log and never sent to any AI. Nothing is stored.

## Run it

You need either Docker or a current Node.js. No keys are required.

```bash
docker compose up --build        # then open http://localhost:3000
```

```bash
npm install
npm run dev                      # then open http://localhost:3000
```

Production build: `npm run build && npm start`. It works offline: the call logic runs in the browser and Vaani's voice comes from the bundled voice pack in `public/voice/`.

Optional keys go in `.env.local` (see `.env.example`). Docker reads that file too.

## Try a call

1. Press **Call Vaani**. Vaani greets you (turn your sound on).
2. Tap **Ask about payment**, or type what a farmer would say.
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

**Break it on purpose:**

| Do this | Vaani does this |
|---|---|
| Tick **Noisy line** | Asks twice, then offers the keypad |
| Tick **Payment data unavailable** | Says so, never guesses |
| Enter a wrong code twice | Ends the call without revealing anything |
| Stay silent | Repeats once, then says goodbye |
| Ask something off-topic | Answers it from the internet (with a Gemini key), otherwise says what it can help with |

## Talk to it, hands-free

Turn on **Live speech**, press **Call Vaani**, and talk.

1. Vaani speaks a line, then the microphone opens by itself.
2. A 1.2 second pause ends your turn. Eight seconds of silence counts as silence.
3. The microphone is off while Vaani speaks, so it never hears itself.

Speech recognition runs on your machine through the Vaani speech service (port 8793). Audio does not leave it. The **Hold to speak** button still works as a manual override.

The pause and noise settings are constants at the top of `src/providers/speech/recorder.ts`.

## Ask it anything

With `GEMINI_API_KEY` set, a question outside the payment check is answered from the internet in two short spoken sentences, in the caller's language. Only the question text is sent: no code, phone number or farmer record, and never the caller's own payment status. Answers are labelled **AI, unreviewed**.

If the key has no search quota, Vaani answers from general knowledge and declines anything live, such as today's weather. Details are in ADR-014.

## Optional extras

| Extra | How | What it adds |
|---|---|---|
| Any-language replies | `GEMINI_API_KEY=...` in `.env.local` | Callers can use words outside the keyword lists. Vaani words its lines in 12 more languages and answers open questions. |
| Live speech | Run the Vaani speech service, then turn on **Live speech** | Hands-free talking. Recognition runs on the machine. |
| Saved voice | Run Vaani Studio (`VAANI_STUDIO_URL`) | Any line, in any language, in a saved voice. |

Without them, everything in **Try a call** still works.

Running in Docker, `compose.yaml` points the app at Studio and the speech service on your host through `host.docker.internal`, and mounts `~/.vaani` read-only for the service token.

## How it works

- **A state machine** (`src/domain/conversation/machine.ts`) is the only thing that moves a call forward. The same input always gives the same result, and you cannot reach a payment result without the code.
- **Understanding.** Keywords in 14 Indian languages, in their own scripts and romanised, decide first. Cloud AI is asked only about words the keywords can't explain (ADR-013).
- **Spoken form.** Amounts, dates and codes are turned into words before speaking, so "₹୨,୦୦୦" is read as "ଦୁଇ ହଜାର ଟଙ୍କା" (ADR-012).
- **Fixed message set.** 19 reviewed lines per language. Amounts and dates come only from the record (ADR-001).

```
src/domain/conversation/   state machine
src/domain/intents/        keyword intents, spoken-digit normaliser
src/domain/messages/       message catalogue, spoken form
src/data/                  synthetic farmers, language packs, number words
src/app/api/               API routes (docs/API_CONTRACTS.md)
src/components/            phone, conversation, demo inspector
src/providers/             speech, voice, AI
public/voice/              voice pack
```

## Language status

| Language | Status |
|---|---|
| Odia (standard) | All 19 lines written; native-speaker review pending. Voice pack covers every demo line. |
| Hindi, English (India) | All 19 lines written, with spoken numbers; review pending. Voice pack covers every demo line. |
| Sambalpuri | No hand-written text yet (ADR-007). With a Gemini key the lines are AI-worded and labelled; otherwise the app says the text is unavailable instead of falling back to standard Odia. |
| 10 more languages | AI-worded at run time when a key is set. |

## Our own models and Vaani Studio

Vaani is built on our own work, not only on third-party services:

- **Our own speech and language models** for **Indian English** and **Odia**, including Odia dialects such as Sambalpuri.
- **Vaani Studio**, our own voice studio, where Odia voices are recorded, cloned and saved. The app speaks through it when it is running, and the bundled voice pack in `public/voice/` was made with it.

> **Non-commercial use only.** The models, the voices and the voice pack are for research, education and non-commercial demos. Do not use them in a commercial product or service. The MIT licence covers the source code only.

## Check

```bash
npm test             # unit tests and the 18 TEST_PLAN scenarios
npm run typecheck
npm run lint
npx tsx scripts/check-voice-pack.mts http://localhost:3000   # every line of a demo call has a clip
```

## Docs

The specification is in [`docs/`](docs/). Start with `PRODUCT_BRIEF.md` and `DEMO_SCRIPT.md`. Decisions that change the spec are in `docs/DECISIONS.md`.

## Licence

Code: MIT, see [`LICENSE`](LICENSE). Models, voices and voice pack: non-commercial use only (see above).
