import { describe, expect, it } from "vitest";
import { scriptLanguage } from "@/data/languages/registry";
import { parseIntent } from "@/domain/intents/intentParser";
import { normaliseDigits } from "@/domain/intents/digitNormalizer";
import { STATUS_MESSAGE, createPaymentLookup, resultUtterance } from "@/domain/payments/paymentService";
import { checkOtp, MAX_OTP_ATTEMPTS } from "@/domain/otp/otpService";
import { DEMO_FARMERS } from "@/repositories/farmer-repository";
import { renderMessage, fill, LANGUAGE_PACKS, MESSAGE_IDS } from "@/domain/messages/catalogue";

describe("intent parser", () => {
  it.each([
    "Mo Kisan tanka asila ki?",
    "ମୋ କିଷାନ ଟଙ୍କା ଆସିଲା କି?",
    "mo kisan paisa aaya ki",
    "Has my Kisan money arrived?",
    "Mera Kisan ka paisa aaya kya?",
    "kisti asila na?", // a payment question containing "na" is still a payment question
  ])("recognises a payment question: %s", (text) => {
    expect(parseIntent(text).intent).toBe("CHECK_PAYMENT_STATUS");
  });

  it.each([["haan", "YES"], ["ହଁ", "YES"], ["hau", "YES"], ["yes", "YES"], ["na", "NO"], ["ନାହିଁ", "NO"], ["no", "NO"],
    ["puni kuha", "REPEAT"], ["repeat", "REPEAT"], ["bhasa badalantu", "CHANGE_LANGUAGE"], ["Sambalpuri re kuha", "CHANGE_LANGUAGE"]])(
    "%s is %s", (text, intent) => {
      expect(parseIntent(text).intent).toBe(intent);
    });

  it("an unrelated question is out of scope", () => {
    expect(parseIntent("What will the weather be tomorrow?").intent).toBe("OUT_OF_SCOPE");
  });

  it("empty or punctuation-only input is unknown", () => {
    expect(parseIntent("").intent).toBe("UNKNOWN");
    expect(parseIntent(" ।?! ").intent).toBe("UNKNOWN");
  });

  it("a contradictory answer is not taken as yes or no", () => {
    expect(parseIntent("haan na").intent).toBe("UNKNOWN");
  });
});

describe("digit normaliser", () => {
  it.each([
    ["4729", "4729"],
    ["4 7 2 9", "4729"],
    ["୪୭୨୯", "4729"],
    ["chari sata dui naa", "4729"],
    ["ଚାରି ସାତ ଦୁଇ ନଅ", "4729"],
    ["char saat do nau", "4729"],
    ["four seven two nine", "4729"],
    ["mo code holo 4 7 2 9", "4729"],
    ["चार सात दो नौ", "4729"],
    ["teen aath ek chhah", "3816"],
    ["three eight one six", "3816"],
  ])("%s -> %s", (text, digits) => {
    expect(normaliseDigits(text)).toEqual({ ok: true, digits });
  });

  it("does not guess an ambiguous word (na = no or nine)", () => {
    expect(normaliseDigits("chari sata dui na")).toEqual({ ok: false, reason: "AMBIGUOUS" });
  });

  it("rejects anything that is not exactly four digits", () => {
    expect(normaliseDigits("472")).toEqual({ ok: false, reason: "WRONG_LENGTH" });
    expect(normaliseDigits("47291")).toEqual({ ok: false, reason: "WRONG_LENGTH" });
    expect(normaliseDigits("hello")).toEqual({ ok: false, reason: "NO_DIGITS" });
  });
});

describe("payment mapping", () => {
  it.each([["PAID", "M04"], ["EKYC_PENDING", "M05"], ["LAND_PENDING", "M06"], ["AADHAAR_BANK_PENDING", "M07"], ["NOT_RELEASED", "M08"]] as const)(
    "%s maps to %s", (status, id) => {
      expect(STATUS_MESSAGE[status]).toBe(id);
    });

  it("fixtures cover every payment status", () => {
    const seen = new Set(DEMO_FARMERS.flatMap((f) => [f.nationalScheme.status, f.stateScheme?.status]).filter(Boolean));
    expect([...seen].sort()).toEqual(Object.keys(STATUS_MESSAGE).sort());
  });

  it("a paid result carries exactly the record's amount, date and bank", () => {
    const farmer = DEMO_FARMERS.find((f) => f.id === "demo-farmer-001")!;
    const { state } = createPaymentLookup().lookup(farmer);
    expect(resultUtterance(state!)).toEqual({ messageId: "M04", params: { schemeId: "state", amount: "2000", date: "2026-10-14", bank: "1234" } });
  });

  it("a pending result carries no amount or date", () => {
    const farmer = DEMO_FARMERS.find((f) => f.id === "demo-farmer-001")!;
    expect(resultUtterance(createPaymentLookup().lookup(farmer).national)).toEqual({ messageId: "M05", params: { schemeId: "national" } });
  });
});

describe("OTP", () => {
  const farmer = DEMO_FARMERS[0];
  it("the right code verifies", () => expect(checkOtp(farmer, farmer.demoOtp, 0)).toEqual({ verified: true }));
  it("wrong codes count down to the limit", () => {
    expect(checkOtp(farmer, "0000", 0)).toEqual({ verified: false, attemptsLeft: MAX_OTP_ATTEMPTS - 1 });
    expect(checkOtp(farmer, "0000", 1)).toEqual({ verified: false, attemptsLeft: 0 });
  });
});

describe("message catalogue", () => {
  it("every pack covers every message ID", () => {
    for (const pack of Object.values(LANGUAGE_PACKS)) expect(Object.keys(pack.messages).sort()).toEqual([...MESSAGE_IDS].sort());
  });

  it("drops an optional clause when its value is missing, and fails loudly on a missing required value", () => {
    expect(fill("Paid.[[ Account {bank}.]]", {})).toBe("Paid.");
    expect(fill("Paid.[[ Account {bank}.]]", { bank: "1234" })).toBe("Paid. Account 1234.");
    expect(() => fill("{amount}", {})).toThrow();
  });

  it("renders Odia digits and record values, never another language's text", () => {
    const or = renderMessage({ messageId: "M03", params: { digits: "4729" } }, "or");
    expect(or.text).toContain("୪ ୭ ୨ ୯");
    expect(or.english).toContain("4-7-2-9");
    const paid = renderMessage({ messageId: "M04", params: { schemeId: "state", amount: "2000", date: "2026-10-14", bank: "1234" } }, "or");
    expect(paid.text).toContain("₹୨,୦୦୦ ୧୪ ଅକ୍ଟୋବର ୨୦୨୬");
    expect(paid.text).toContain("୧୨୩୪");
    expect(paid.text).not.toMatch(/[0-9A-Za-z]/); // no English month or Latin digits leak into the Odia line
    const sam = renderMessage({ messageId: "M01" }, "or-sambalpuri");
    expect(sam.text).toBeNull(); // no Sambalpuri text yet: shown as unavailable, not borrowed from Odia
    expect(sam.audioPath).toBeNull();
  });
});

describe("keywords cover every language before any AI is asked", () => {
  it.each([
    ["मेरा किसान का पैसा आया क्या?", "CHECK_PAYMENT_STATUS"],
    ["என் கிசான் பணம் வந்ததா?", "CHECK_PAYMENT_STATUS"],
    ["আমার টাকা এসেছে?", "CHECK_PAYMENT_STATUS"],
    ["mera installment kab aayega", "CHECK_PAYMENT_STATUS"],
    ["ஆமாம்", "YES"],
    ["అవును", "YES"],
    ["नहीं", "NO"],
    ["இல்லை", "NO"],
    ["फिर से बोलिए", "REPEAT"],
  ])("%s is %s", (text, intent) => {
    expect(parseIntent(text).intent).toBe(intent);
  });

  it("naming a language asks for that language", () => {
    expect(parseIntent("Hindi mein boliye")).toMatchObject({ intent: "CHANGE_LANGUAGE", language: "hi" });
    expect(parseIntent("ସମ୍ବଲପୁରୀରେ କୁହନ୍ତୁ")).toMatchObject({ intent: "CHANGE_LANGUAGE", language: "or-sambalpuri" });
    expect(parseIntent("bhasa badalantu")).toMatchObject({ intent: "CHANGE_LANGUAGE", language: undefined });
  });

  it("what keywords cannot explain is left for AI", () => {
    expect(parseIntent("bijli bill kitna hai").intent).toBe("OUT_OF_SCOPE");
  });
});

describe("language from script, no AI", () => {
  it.each([["मेरा पैसा", "hi"], ["ମୋ ଟଙ୍କା", "or"], ["என் பணம்", "ta"], ["আমার টাকা", "bn"], ["my money", null]] as const)("%s -> %s", (text, code) => {
    expect(scriptLanguage(text)).toBe(code);
  });
});
