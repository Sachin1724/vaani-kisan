# UI and interaction specification

## 1. Design objective

The dashboard is for a developer/judge to observe a farmer's voice
journey. The farmer-facing interaction itself should be simple,
audio-led and respectful.

## 2. Desktop layout

Three-column layout: - Left: phone simulator, approximately 25% width. -
Centre: conversation, approximately 50% width. - Right: demo inspector,
approximately 25% width.

Use a max-width container and responsive grid. On smaller screens, stack
panels in this order: phone, conversation, demo inspector.

## 3. Phone simulator

Required: - Demo farmer selector. - Farmer name, state and preferred
language. - Start call / End call. - Large hold-to-speak control. -
Listening, processing and speaking visual states. - Numeric keypad. -
Call timer. - Connection label: `DEMO CALL`. - Microphone permission and
error feedback.

Do not show a real phone number. Use test IDs or masked demo numbers.

## 4. Conversation panel

Each farmer message: - Transcript. - Input mode icon (voice, keypad or
demo text). - Optional confidence value. - Timestamp.

Each Vaani message: - Native-language text. - Small English meaning for
the evaluator. - Message ID. - Replay control. - Audio state: playing,
ready, missing or unavailable.

Keep the conversation scroll position at the latest message unless the
user scrolls upward.

## 5. Demo inspector

Show: - Current state. - Last event. - Last message ID. - Selected
farmer ID. - Current language. - OTP status (not the OTP itself after
verification). - ASR retry count. - Silence count. - Payment result
codes. - Transcript input and submit. - Sample utterance buttons. -
Noise simulation toggle. - Reset session.

## 6. Visual system

Suggested palette: - Deep navy: `#101828` - Blue: `#2457E6` - Soft
background: `#F7F8FC` - White surfaces: `#FFFFFF` - Success: `#16845B` -
Warning: `#B7791F` - Error: `#C0392B` - Secondary text: `#667085`

Use: - Large readable type. - High contrast. - Generous spacing. - Clear
focus states. - Rounded but not excessively decorative panels. - Avoid
relying on colour alone to communicate status. - Use native script fonts
that render the selected language correctly.

## 7. Accessibility

-   All controls must be keyboard accessible.
-   Visible focus indicator.
-   Buttons have descriptive labels.
-   Minimum comfortable touch target around 44×44 CSS pixels.
-   Do not autoplay loud audio unexpectedly; start audio only after the
    user starts the call or explicitly enables playback.
-   Provide replay and pause.
-   Respect reduced-motion preferences.
-   Provide text equivalent for every spoken message.
-   Never make text input the only way to progress.

## 8. Required UI states

-   Idle / no call.
-   Calling.
-   Listening.
-   Processing speech.
-   Vaani speaking.
-   Awaiting OTP.
-   Confirming OTP.
-   Payment lookup.
-   Result.
-   Retry prompt.
-   Keypad fallback.
-   Provider unavailable.
-   Audio missing.
-   Call ended.
