# Test plan and acceptance criteria

## 1. Unit tests

### Intent parser

-   Recognises payment-status question in each configured language.
-   Recognises common mixed-language phrases.
-   Recognises YES, NO, REPEAT and CHANGE_LANGUAGE.
-   Unrelated question returns OUT_OF_SCOPE.
-   Empty or punctuation-only input returns UNKNOWN.

### Digit normaliser

-   Handles numeric digits.
-   Handles supported language number words.
-   Does not guess when a spoken number is ambiguous.
-   Returns invalid when the result is not exactly four digits.

### Payment mapping

-   PAID maps to M04.
-   EKYC_PENDING maps to M05.
-   LAND_PENDING maps to M06.
-   AADHAAR_BANK_PENDING maps to M07.
-   NOT_RELEASED maps to M08.
-   Missing beneficiary maps to M09.

### OTP

-   Correct code + YES proceeds.
-   Correct code + NO returns to capture.
-   Wrong code increments attempt count.
-   Attempt limit ends verification.
-   No payment lookup before verification.

## 2. End-to-end scenarios

  -----------------------------------------------------------------------
  ID                      Scenario                Expected result
  ----------------------- ----------------------- -----------------------
  E2E-01                  Start call              M01 greeting

  E2E-02                  Ask payment question    M02 OTP request

  E2E-03                  Correct OTP             Payment lookup

  E2E-04                  Paid record             M04 with exact fixture
                                                  amount/date

  E2E-05                  eKYC pending            M05

  E2E-06                  Land pending            M06

  E2E-07                  Aadhaar-bank pending    M07

  E2E-08                  Not released            M08

  E2E-09                  Unknown demo ID         M09

  E2E-10                  Wrong OTP twice         M16 then M17

  E2E-11                  Low confidence twice    Retry then keypad

  E2E-12                  Third recognition       Safe end/callback
                          failure                 message

  E2E-13                  Repeat                  Same message replays;
                                                  state does not advance

  E2E-14                  Change language         Same meaning in
                                                  selected supported
                                                  language

  E2E-15                  Data unavailable        M15; no guessed result

  E2E-16                  Missing audio           Text shown; no
                                                  wrong-language fallback

  E2E-17                  End call during         Microphone stops
                          listening               

  E2E-18                  Reset                   New clean session
  -----------------------------------------------------------------------

## 3. Manual language testing

For every configured language: - Test at least 10 common utterances. -
Test male and female speakers where possible. - Test different ages and
regional accents. - Test quiet room and moderate background noise. -
Record false intent matches and missed intents. - Have a native speaker
review every fixed response. - Verify that instructions are
understandable without reading English.

## 4. Usability test

Ask 5--10 representative users or community facilitators to complete the
flow. Do not coach them through each screen.

Measure: - Completion without help. - Time to complete. - Whether they
understand the payment status. - Whether they can repeat the next
action. - Whether they trust the explanation. - Whether any wording
feels confusing or disrespectful.

## 5. Release gate

Do not call the prototype ready until: - All E2E tests pass. - Payment
results match fixtures exactly. - OTP gate cannot be bypassed. - No
secrets are exposed. - No real personal data is present. - At least one
full language pack has native-speaker approval. - Demo mode works
without network access.
