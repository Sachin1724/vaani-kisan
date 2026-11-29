// Shared types for the Vaani Kisan prototype (see docs/DATA_MODEL.md).

export type PaymentStatus = "PAID" | "EKYC_PENDING" | "LAND_PENDING" | "AADHAAR_BANK_PENDING" | "NOT_RELEASED";

export type SchemePayment = {
  schemeId: "national" | "state";
  schemeName: string; // English label for the evaluator; spoken names come from the language pack
  status: PaymentStatus;
  amount?: number;
  paidAt?: string; // ISO date, only when PAID
  bankLast4?: string; // synthetic only
};

export type DemoFarmer = {
  id: string;
  displayName: string;
  demoPhone: string; // test ID, never a real number
  district: string;
  state: string;
  preferredLanguage: LanguageCode;
  demoOtp: string;
  nationalScheme: SchemePayment;
  stateScheme?: SchemePayment;
};

export type LanguageCode = import("@/data/languages/registry").LanguageInfo["code"];

export type MessageId =
  | "M01" | "M02" | "M03" | "M04" | "M05" | "M06" | "M07" | "M08" | "M09" | "M10"
  | "M11" | "M12" | "M13" | "M14" | "M15" | "M16" | "M17" | "M18" | "M19";

export type ReviewStatus = "draft" | "reviewed" | "approved";

export type PackMessage = {
  text: string | null; // null: no reviewed text in this language yet
  english: string;
  audio?: string; // path under /public, only when a reviewed recording exists
};

export type LanguagePack = {
  code: LanguageCode;
  displayName: string;
  nativeName: string;
  script: string;
  voiceVariant: string;
  reviewStatus: ReviewStatus;
  reviewer: string | null;
  reviewDate: string | null;
  wordedBy?: "team" | "ai";
  limitations: string;
  schemes: { national: string; state: string };
  messages: Record<MessageId, PackMessage>;
};

// What Vaani says: a message ID plus the record values it needs. Rendered per language at display
// time, so "change language" replays the same meaning.
// freeText: an open answer worded at run time (never a reviewed line); messageId is then only a placeholder
export type Utterance = { messageId: MessageId; params?: Record<string, string>; freeText?: string };

export type ConversationState =
  | "IDLE" | "CALLING" | "AWAITING_INTENT" | "OTP_REQUESTED" | "OTP_CAPTURED" | "OTP_CONFIRMATION"
  | "PAYMENT_LOOKUP" | "RESULT_NATIONAL" | "RESULT_STATE" | "CALLBACK_OFFER" | "DATA_UNAVAILABLE"
  | "CALL_FAILED" | "ENDED";

export type InputMode = "transcript" | "voice" | "keypad";

export type Intent =
  | "CHECK_PAYMENT_STATUS" | "YES" | "NO" | "REPEAT" | "CHANGE_LANGUAGE" | "OUT_OF_SCOPE" | "UNKNOWN";

export type PaymentResult = { scheme: SchemePayment; messageId: MessageId };
