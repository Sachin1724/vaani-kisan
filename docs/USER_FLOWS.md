# User flows and conversation state

## 1. Primary journey

### A. Start

1.  Operator selects one synthetic farmer.
2.  UI shows name, masked demo number, state and preferred language.
3.  Operator presses **Start call**.
4.  Vaani plays the greeting and enters `AWAITING_INTENT`.

### B. Ask about payment

Example utterances: - "Has my Kisan money arrived?" - "Mera Kisan ka
paisa aaya kya?" - "Mo Kisan tanka asila ki?" - "আমার কিষানের টাকা এসেছে
কি?"

The intent parser recognises `CHECK_PAYMENT_STATUS`. If the utterance is
unclear, Vaani asks the user to repeat.

### C. Verify identity

1.  Vaani asks the caller to say the four-digit demo code.
2.  UI displays a simulated SMS panel.
3.  Farmer says the digits or enters them on keypad.
4.  Vaani repeats the digits individually.
5.  Farmer confirms YES or NO.
6.  If YES, compare with the selected synthetic profile.
7.  If NO, return to digit capture.
8.  After two wrong verification attempts, end the call.

This is a simulation only. No real SMS or identity verification occurs.

### D. Payment results

After successful verification: 1. Read the national scheme result. 2.
Read the configured state scheme result only if the demo profile has
one. 3. For each result, provide amount/date when PAID, or a
plain-language reason and next step when pending. 4. Offer replay. 5.
Offer a simulated callback preference.

### E. Finish

Play goodbye, set call state to `ENDED`, and show a short session
summary.

## 2. State transition table

  ------------------------------------------------------------------------------
  Current state      Input                  Action            Next state
  ------------------ ---------------------- ----------------- ------------------
  IDLE               Start call             Create session    CALLING

  CALLING            Connected              Play greeting     AWAITING_INTENT

  AWAITING_INTENT    CHECK_PAYMENT_STATUS   Ask OTP           OTP_REQUESTED

  AWAITING_INTENT    OUT_OF_SCOPE           Explain scope     AWAITING_INTENT

  OTP_REQUESTED      4 digits               Read digits back  OTP_CONFIRMATION

  OTP_REQUESTED      Invalid digits         Ask again         OTP_REQUESTED

  OTP_CONFIRMATION   NO                     Re-enter code     OTP_REQUESTED

  OTP_CONFIRMATION   YES + correct          Fetch mock status PAYMENT_LOOKUP

  OTP_CONFIRMATION   YES + wrong            Error and retry   OTP_REQUESTED

  PAYMENT_LOOKUP     Records found          Read national     RESULT_NATIONAL
                                            result            

  RESULT_NATIONAL    Continue               Read state result RESULT_STATE
                                            if present        

  RESULT_STATE       Complete               Offer callback    CALLBACK_OFFER

  CALLBACK_OFFER     YES                    Store demo        GOODBYE
                                            preference        

  CALLBACK_OFFER     NO                     Skip callback     GOODBYE

  GOODBYE            Message played         End session       ENDED

  Any active state   End call               Stop              ENDED
                                            audio/capture     
  ------------------------------------------------------------------------------

## 3. Error rules

-   ASR confidence below configured threshold: ask to repeat.
-   Two consecutive low-confidence attempts: offer keypad.
-   Third failure: explain that Vaani cannot hear clearly and end or
    offer retry.
-   Six seconds of silence: repeat current prompt once.
-   Second silence: end politely.
-   Data lookup timeout: state that information is temporarily
    unavailable; do not guess.
-   Missing language audio: display text and a "voice unavailable"
    notice; never use another language's audio.
-   User says "repeat": replay the current fixed message without
    advancing the state.
-   User says "change language": open the language picker and replay the
    current message in the selected supported language.

## 4. State machine rules

-   Only the state machine can advance the conversation.
-   UI components dispatch events; they do not directly set domain
    states.
-   Duplicate events must be ignored where they could cause double
    verification or duplicate payment reads.
-   Ending a call cancels active microphone capture and audio playback.
-   Every transition is recorded in a local, redacted demo event log.
