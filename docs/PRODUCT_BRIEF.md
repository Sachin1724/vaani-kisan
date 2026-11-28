# Product brief

## 1. Product summary

Vaani is a voice-first interface for farmers who need clear information
about government agricultural payments but find digital portals
difficult to use. A farmer asks a question in a supported language;
Vaani verifies the demo caller and reads a status explanation aloud.

## 2. Problem

When a payment does not arrive, a farmer may not know whether the reason
is incomplete eKYC, land-record verification, bank-account seeding, or
an instalment that has not yet been released. Existing digital checks
can require reading, typing, OTP entry, captcha completion and
navigating multiple pages. Farmers may consequently depend on relatives,
agents or travel to a service centre just to discover the reason.

## 3. Primary users

-   Small and marginal farmers in rural and remote areas.
-   Older farmers and users with low literacy or limited digital
    confidence.
-   Farmers who speak a local language or dialect more comfortably than
    English.
-   Family members or community facilitators helping a farmer use the
    service.

Do not treat low literacy as lack of intelligence or capability. The
interface must be respectful, patient and non-judgmental.

## 4. User need

"When my agricultural payment does not arrive, I want to ask a simple
question in a language I understand and hear what happened and what I
should do next."

## 5. Value proposition

-   No reading-heavy portal workflow.
-   No typing required in the intended voice interaction.
-   Plain-language explanations rather than technical status codes.
-   Same interaction pattern across supported languages.
-   Fixed, reviewed answers grounded in the supplied record.
-   A clear statement when information is unavailable.

## 6. MVP use case

**Check payment status for a synthetic beneficiary.**

The prototype supports: - Simulated incoming call. - Farmer profile
selection. - Voice or typed transcript input. - Simulated OTP challenge
and confirmation. - Lookup of two sample scheme records (national and
state-specific). - Fixed response based on payment status. - Spoken
response using an available reviewed recording or configured TTS. -
Repeat, language change, keypad fallback and end call.

## 7. Out of scope

-   Real PM-KISAN or state scheme account lookup.
-   Real Aadhaar authentication or OTP delivery.
-   Bank account access or balance checks.
-   Initiating, correcting or releasing payments.
-   Filing grievances with government departments.
-   Automated advice on eligibility or legal entitlement.
-   Full coverage of all Indian languages and dialects at launch.
-   Production telephony, missed-call routing and WhatsApp Business
    integration.

## 8. Success definition

A first-time demo user can complete the flow with no visual reading
beyond selecting a demo profile, understands the result, and can state
the next step. The application displays the same result as the synthetic
record and never fabricates a payment status.

## 9. Product principles

1.  Voice first, screen supported.
2.  Respect the user's language and pace.
3.  Explain actions, not just statuses.
4.  Deterministic facts; no generative payment claims.
5.  Accessible fallback when speech fails.
6.  Honest boundaries: clearly label mock data and unavailable services.
