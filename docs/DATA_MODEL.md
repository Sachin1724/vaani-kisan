# Data model and fixed messages

## 1. Data principles

-   All prototype farmer records must be fictional.
-   Do not use real mobile numbers, Aadhaar numbers, bank account
    numbers or real OTPs.
-   Use clearly synthetic identifiers.
-   Store only the fields needed for the demo.
-   Mask phone and bank values in the interface.

## 2. Farmer record

``` ts
type PaymentStatus =
  | "PAID"
  | "EKYC_PENDING"
  | "LAND_PENDING"
  | "AADHAAR_BANK_PENDING"
  | "NOT_RELEASED";

type SchemePayment = {
  schemeId: string;
  schemeName: string;
  status: PaymentStatus;
  amount?: number;
  paidAt?: string;       // ISO date, only when PAID
  bankLast4?: string;    // synthetic only
  nextActionMessageId?: string;
};

type DemoFarmer = {
  id: string;
  displayName: string;
  demoPhone: string;
  district: string;
  state: string;
  preferredLanguage: string;
  demoOtp: string;
  nationalScheme: SchemePayment;
  stateScheme?: SchemePayment;
};
```

## 3. Payment status mapping

  Status                 Message ID   Meaning
  ---------------------- ------------ -------------------------------------------
  PAID                   M04          Payment credited; include amount and date
  EKYC_PENDING           M05          eKYC needs completion
  LAND_PENDING           M06          Land record verification pending
  AADHAAR_BANK_PENDING   M07          Bank/Aadhaar linkage needs checking
  NOT_RELEASED           M08          Instalment not released yet
  Unknown beneficiary    M09          No synthetic record found

Only show amount/date/bank details when they exist in the record. Do not
fabricate missing fields.

## 4. Fixed message catalogue

Core IDs: - M01 greeting - M02 OTP request - M03 OTP read-back
confirmation - M04 payment credited - M05 eKYC pending - M06 land
verification pending - M07 bank/Aadhaar linkage pending - M08 instalment
not released - M09 beneficiary not found - M10 callback permission - M11
did not hear clearly - M12 keypad fallback - M13 out-of-scope request -
M14 goodbye - M15 data service unavailable - M16 incorrect OTP - M17 OTP
attempts exhausted - M18 callback preference saved

Each message entry:

``` ts
type FixedMessage = {
  id: string;
  language: string;
  text: string;
  englishMeaning: string;
  audioPath?: string;
  placeholders?: string[];
  reviewStatus: "draft" | "reviewed" | "approved";
};
```

## 5. Example synthetic fixture

Use obvious test-only data:

``` json
{
  "id": "demo-farmer-001",
  "displayName": "Demo Farmer A",
  "demoPhone": "TEST-0001",
  "district": "Demo District",
  "state": "Odisha",
  "preferredLanguage": "or",
  "demoOtp": "4729",
  "nationalScheme": {
    "schemeId": "national-demo",
    "schemeName": "National farmer assistance (demo)",
    "status": "EKYC_PENDING"
  },
  "stateScheme": {
    "schemeId": "state-demo",
    "schemeName": "State farmer assistance (demo)",
    "status": "PAID",
    "amount": 2000,
    "paidAt": "2026-10-14",
    "bankLast4": "1234"
  }
}
```

Create additional fixtures to cover every payment status. Do not imply
that the example is a real scheme record.

## 6. Session and event model

A session may contain: - Session ID. - Demo farmer ID. - Selected
language. - Current state. - Started/ended timestamps. - Message IDs
played. - Retry counters. - Callback preference. - Test result.

Do not persist raw microphone audio or OTP values in logs. For the demo,
clear session state when reset is pressed.
