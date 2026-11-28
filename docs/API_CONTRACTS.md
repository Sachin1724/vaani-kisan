# Internal API contracts

These are internal prototype contracts, not official government APIs.

## 1. `POST /api/demo/session`

Create a simulated call session.

Request:

``` json
{ "farmerId": "demo-farmer-001", "language": "or" }
```

Response:

``` json
{
  "sessionId": "session-demo-123",
  "state": "GREETING",
  "message": {
    "id": "M01",
    "text": "Reviewed greeting text"
  }
}
```

## 2. `POST /api/demo/intent`

Process a typed or recognised utterance.

Request:

``` json
{
  "sessionId": "session-demo-123",
  "input": "Mera Kisan ka paisa aaya kya?",
  "inputMode": "transcript"
}
```

Response:

``` json
{
  "intent": "CHECK_PAYMENT_STATUS",
  "normalisedText": "mera kisan ka paisa aaya kya",
  "nextState": "OTP_REQUESTED",
  "messageId": "M02"
}
```

## 3. `POST /api/demo/otp/confirm`

Request:

``` json
{
  "sessionId": "session-demo-123",
  "digits": "4729",
  "confirmed": true
}
```

Response:

``` json
{
  "verified": true,
  "nextState": "PAYMENT_LOOKUP"
}
```

Never log the OTP request body.

## 4. `GET /api/demo/payment-status?sessionId=...`

Response:

``` json
{
  "nationalScheme": {
    "status": "EKYC_PENDING",
    "messageId": "M05"
  },
  "stateScheme": {
    "status": "PAID",
    "messageId": "M04",
    "amount": 2000,
    "paidAt": "2026-10-14"
  }
}
```

## 5. `POST /api/demo/callback`

Request:

``` json
{
  "sessionId": "session-demo-123",
  "wantsCallback": true
}
```

Response:

``` json
{
  "saved": true,
  "mode": "SIMULATED"
}
```

## 6. `POST /api/speech/transcribe` --- optional live mode

Request: multipart form data containing `audio` and optional
`preferredLanguage`.

Response:

``` json
{
  "transcript": "Mera Kisan ka paisa aaya kya?",
  "language": "hi",
  "confidence": 0.87,
  "provider": "configured-provider"
}
```

If confidence is not provided by the speech provider, return `null`, not
an invented score.

## 7. Error response format

``` json
{
  "error": {
    "code": "SPEECH_PROVIDER_UNAVAILABLE",
    "message": "Speech recognition is temporarily unavailable.",
    "recoverable": true
  }
}
```

Suggested codes: - `SESSION_NOT_FOUND` - `INVALID_STATE` -
`INVALID_OTP_FORMAT` - `OTP_MISMATCH` - `OTP_ATTEMPTS_EXHAUSTED` -
`FARMER_NOT_FOUND` - `SPEECH_PROVIDER_UNAVAILABLE` -
`LANGUAGE_NOT_SUPPORTED` - `AUDIO_ASSET_MISSING` -
`PAYMENT_DATA_UNAVAILABLE`

## 8. API rules

-   Validate every request and response.
-   Use server-side provider credentials only.
-   Add basic request size limits for audio.
-   Return explicit error codes.
-   Do not expose internal stack traces.
-   Demo endpoints must only access synthetic fixtures.
