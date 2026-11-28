# Privacy, security and risks

## 1. Prototype data boundary

This prototype uses fictional records only. It does not connect to
government, Aadhaar, bank or payment systems.

Never paste real beneficiary data into demo fixtures, logs, screenshots
or video recordings.

## 2. OTP boundary

The OTP is simulated. It is not sent by SMS and is not an Aadhaar OTP.

-   Use synthetic codes only.
-   Never log OTP values.
-   Do not reuse the same demo OTP in a production system.
-   A real deployment would require an approved identity and consent
    design.

## 3. Speech and privacy

Speech may contain names, phone numbers or other personal information.

For the prototype: - Request microphone permission only when needed. -
Do not persist raw audio by default. - Avoid retaining transcripts
beyond the demo session. - Redact personal data from logs. - Tell users
when an external speech provider processes audio. - Keep API credentials
on the server.

## 4. Key risks

  -----------------------------------------------------------------------
  Risk                    Impact                  Mitigation
  ----------------------- ----------------------- -----------------------
  No authorised           Incorrect or stale      Use mock data in
  government data access  answer                  prototype; require
                                                  official integration
                                                  for production

  ASR poor in             Wrong intent or digits  Native-speaker testing,
  dialect/noise                                   confirmation, keypad
                                                  fallback

  Wrong translation       Farmer takes wrong      Human-reviewed fixed
                          action                  message catalogue

  Privacy breach          Exposure of sensitive   Data minimisation,
                          data                    encryption, access
                                                  control, retention
                                                  policy

  Network outage          Service unavailable     Clear failure message;
                                                  retry/callback option

  User assumes Vaani is   Misplaced trust         Clear identity and demo
  government                                      disclaimer

  Advice too generic      Farmer visits wrong     Validate local
                          office                  next-step instructions
                                                  with relevant
                                                  authorities

  Callback promise cannot Loss of trust           Simulated callback only
  be fulfilled                                    in demo; real callback
                                                  requires operational
                                                  telephony
  -----------------------------------------------------------------------

## 5. Safety rules for payment explanations

-   Never say a payment has arrived unless the source record says PAID.
-   Never invent a payment date, amount or bank detail.
-   Distinguish `NOT_RELEASED` from a beneficiary-specific hold.
-   Do not infer eligibility from a payment status.
-   Do not tell a farmer to share an OTP with an agent or another
    person.
-   Never request full Aadhaar or bank account numbers in the prototype.
-   If data is unavailable, say it is unavailable.

## 6. Production prerequisites

Before real deployment, obtain: - Authorised data-sharing and API
access. - Legal and privacy review. - Threat model and security
assessment. - Consent and grievance-handling process. - Data retention
and deletion policy. - Telephony and callback service. - Language and
dialect validation. - Human escalation and support process.
