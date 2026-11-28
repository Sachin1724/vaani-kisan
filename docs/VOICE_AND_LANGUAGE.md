# Voice and language strategy

## 1. Product rule

The user should not need to read or type to complete the main flow. Text
is displayed as a supporting aid for the demo operator, not as a
requirement for the farmer.

## 2. MVP language scope

For a reliable first prototype, configure a small number of language
packs rather than claiming full national coverage on day one.

Recommended initial demo set: - Hindi (`hi`) - Odia (`or`) - Bengali
(`bn`)

These are configurable examples. The team should choose the languages
for which it can obtain tested speech recognition, reviewed translations
and suitable voices. A language is not "supported" merely because a
dropdown option exists.

## 3. Language pack structure

Each language pack must contain: - ISO language code. - Display name in
English and native script. - Reviewed fixed messages. - Intent examples
and common variants. - Number words for OTP normalisation. - Audio asset
mapping. - Voice name and version. - Reviewer name/role and review
date. - Known limitations.

Example:

``` json
{
  "code": "or",
  "displayName": "Odia",
  "script": "Odia",
  "voiceVariant": "standard",
  "reviewStatus": "approved",
  "messages": {
    "M01": {
      "text": "REVIEWED ODIA TEXT",
      "english": "Hello. How can I help you check your farmer payment?",
      "audio": "/audio/or/M01.wav"
    }
  }
}
```

Do not use placeholder text in a public demo. Have a native speaker
review every spoken message.

## 4. Speech pipeline

1.  Capture microphone audio after explicit user action.
2.  Convert to a supported audio format and sample rate.
3.  Send audio to the server-side ASR adapter.
4.  Receive transcript, detected language and confidence if supplied by
    provider.
5.  Normalise whitespace, punctuation and digits.
6.  Run intent and entity extraction.
7.  Ask for confirmation when the extracted value is important,
    especially OTP digits.
8.  Use a fixed response message.
9.  Play reviewed audio or configured TTS.

## 5. Provider strategy

Implement a provider interface:

``` ts
export interface SpeechToTextProvider {
  transcribe(input: {
    audio: Blob;
    preferredLanguage?: string;
  }): Promise<{
    transcript: string;
    language?: string;
    confidence?: number;
  }>;
}
```

Provider options: - `DemoTranscriptProvider`: mandatory, deterministic
and offline. - `BhashiniProvider`: optional Indic-language ASR/TTS
integration after account approval and model testing. -
`BrowserSpeechProvider`: optional convenience adapter only; never the
only supported route.

BHASHINI documentation describes ASR, TTS, translation and language
capabilities through a pipeline flow. Check the model catalogue for the
exact language/task combination and test real audio before claiming
support. Its API credentials must remain server-side.

Browser `SpeechRecognition` has limited availability and may use a
server-based recognition service. Do not promise offline browser
recognition unless the target browser and language pack have been
tested.

## 6. Confidence and confirmation

Provider confidence values are not necessarily calibrated or comparable.
Define a provider-specific threshold after testing.

For MVP: - If confidence is absent, do not invent a percentage. - If
confidence is below the tested threshold, ask the user to repeat. -
Always confirm OTP digits by reading them back. - Do not use a
low-confidence transcript to perform a sensitive action.

## 7. Speech UX

-   Use short sentences and familiar vocabulary.
-   Speak slowly enough for comprehension.
-   Avoid acronyms unless explained.
-   Offer repeat at every important step.
-   Never shame the user for an unclear answer.
-   Provide keypad fallback.
-   Stop listening while Vaani is speaking to reduce echo.
-   Show a visible microphone/listening indicator.
-   Ask permission before microphone access.

## 8. Audio asset policy

Use `/public/audio/{language}/{messageId}.wav`.

If an asset is missing: - Show the reviewed text. - Show
`VOICE UNAVAILABLE`. - Disable replay. - Do not play another language's
recording.

Keep a manifest with asset path, language, speaker consent/rights,
recording date and review status.
