import { describe, expect, it } from "vitest";
import { renderMessage, validTemplate, LANGUAGE_PACKS, type AiPhrasing } from "@/domain/messages/catalogue";
import { createSession, reduce, type MachineDeps } from "@/domain/conversation/machine";
import { createPaymentLookup } from "@/domain/payments/paymentService";
import { jsonFarmerRepository } from "@/repositories/farmer-repository";

const en = LANGUAGE_PACKS.or.messages;

describe("AI wording is only used when it cannot change a fact", () => {
  it("accepts a translation that keeps every placeholder and the optional bank clause", () => {
    expect(validTemplate(en.M04.english, "{scheme} के ₹{amount} {date} को आपके बैंक खाते में आ गए।[[ खाते के आखिरी अंक {bank}।]]")).toBe(true);
  });

  it.each([
    ["drops the amount", "{scheme} का पैसा {date} को आ गया।[[ {bank}]]"],
    ["writes its own amount", "{scheme} के ₹2000 {date} को आए।[[ {bank}]]"],
    ["translates a placeholder", "{योजना} के ₹{amount} {date} को आए।[[ {bank}]]"],
    ["loses the optional bank clause", "{scheme} के ₹{amount} {date} को आए। {bank}"],
    ["adds a number", "{scheme} के ₹{amount} {date} को आए, 3 दिन पहले।[[ {bank}]]"],
  ])("rejects wording that %s", (_, candidate) => {
    expect(validTemplate(en.M04.english, candidate)).toBe(false);
  });

  it("keeps the keypad digits in M12", () => {
    expect(validTemplate(en.M12.english, "बटन से भी जवाब दे सकते हैं: हाँ के लिए 1, ना के लिए 2 दबाइए।")).toBe(true);
    expect(validTemplate(en.M12.english, "बटन से भी जवाब दे सकते हैं।")).toBe(false);
  });

  it("fills record values locally into AI wording", () => {
    const ai: AiPhrasing = { messages: { M04: "{scheme} இல் ₹{amount} {date} அன்று வந்தது.[[ கணக்கு {bank}.]]" }, schemes: { national: "பிஎம்-கிசான்", state: "சிஎம்-கிசான்" } };
    const m = renderMessage({ messageId: "M04", params: { schemeId: "national", amount: "2000", date: "2026-11-03", bank: "5678" } }, "ta", ai);
    expect(m.aiPhrased).toBe(true);
    expect(m.text).toContain("பிஎம்-கிசான் இல் ₹2,000");
    expect(m.text).toContain("2026");
    expect(m.text).toContain("கணக்கு 5678");
  });

  it("Hindi and English work with no key: frozen packs, Hindi labelled as AI-worded", () => {
    const hi = renderMessage({ messageId: "M01" }, "hi");
    expect(hi.text).toMatch(/[ऀ-ॿ]/);
    expect(hi.aiPhrased).toBe(true);
    const en = renderMessage({ messageId: "M01" }, "en");
    expect(en.text).toBe("Hello, I'm Vaani. Ask about your Kisan money.");
    expect(en.aiPhrased).toBe(false);
  });

  it("without AI wording a language with no written text shows nothing, not Odia", () => {
    const m = renderMessage({ messageId: "M01" }, "ta");
    expect(m.text).toBeNull();
    expect(m.english).toBe(en.M01.english);
  });

  it("hand-written Odia is never replaced by AI wording", () => {
    const m = renderMessage({ messageId: "M01" }, "or", { messages: { M01: "AI text" }, schemes: { national: "x", state: "y" } });
    expect(m.text).toBe(en.M01.text);
    expect(m.aiPhrased).toBe(false);
  });
});

describe("state machine with AI understanding", () => {
  const deps: MachineDeps = { repo: jsonFarmerRepository, payments: createPaymentLookup(), confidenceThreshold: 0.6 };
  const started = () => {
    let s = createSession("TEST-0002", "or", "t");
    s = reduce(s, { type: "START_CALL" }, deps).session;
    return reduce(s, { type: "CONNECTED" }, deps).session;
  };

  it("acts on the AI's intent for words the keyword list doesn't know, and replies in the caller's language", () => {
    const step = reduce(started(), { type: "INPUT", text: "என் கிசான் பணம் வந்ததா?", mode: "transcript", confidence: null, intent: "CHECK_PAYMENT_STATUS", language: "ta" }, deps);
    expect(step.say.map((u) => u.messageId)).toEqual(["M02"]);
    expect(step.session.language).toBe("ta");
  });

  it("a named language change goes to that language, and replays the prompt", () => {
    const step = reduce(started(), { type: "INPUT", text: "Hindi mein boliye", mode: "transcript", confidence: null, intent: "CHANGE_LANGUAGE", language: "hi" }, deps);
    expect(step.session.language).toBe("hi");
    expect(step.say.map((u) => u.messageId)).toEqual(["M01"]);
  });

  it("the AI cannot skip the code: YES at the greeting is not a confirmation", () => {
    const step = reduce(started(), { type: "INPUT", text: "ஆம்", mode: "transcript", confidence: null, intent: "YES" }, deps);
    expect(step.session.state).toBe("AWAITING_INTENT");
    expect(step.session.results).toBeNull();
  });
});
