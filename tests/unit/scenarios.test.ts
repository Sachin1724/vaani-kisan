import { describe, expect, it } from "vitest";
import { createSession, reduce, type MachineDeps, type MachineEvent, type Session } from "@/domain/conversation/machine";
import { createPaymentLookup } from "@/domain/payments/paymentService";
import { jsonFarmerRepository, UNREGISTERED_PHONE } from "@/repositories/farmer-repository";
import { renderMessage } from "@/domain/messages/catalogue";
import type { LanguageCode, MessageId, Utterance } from "@/types";

// The E2E scenarios of docs/TEST_PLAN.md §2, run against the state machine the UI drives.

function call(phone: string, opts: { language?: LanguageCode; outage?: boolean } = {}) {
  const deps: MachineDeps = {
    repo: jsonFarmerRepository,
    payments: createPaymentLookup({ unavailable: () => Boolean(opts.outage) }),
    confidenceThreshold: 0.6,
  };
  let session: Session = createSession(phone, opts.language ?? "or", "test-session");
  const heard: Utterance[] = [];
  const send = (event: MachineEvent) => {
    const step = reduce(session, event, deps);
    session = step.session;
    heard.push(...step.say);
    return step.say.map((u) => u.messageId);
  };
  const text = (t: string, confidence: number | null = null) => send({ type: "INPUT", text: t, mode: "transcript", confidence });
  return { send, text, heard, get session() { return session; } };
}

const start = (phone = "TEST-0001", opts = {}) => {
  const c = call(phone, opts);
  c.send({ type: "START_CALL" });
  c.send({ type: "CONNECTED" });
  return c;
};
const toCode = (phone = "TEST-0001", opts = {}) => {
  const c = start(phone, opts);
  c.text("Mo Kisan tanka asila ki?");
  return c;
};
const verified = (phone = "TEST-0001", otp = "4729", opts = {}) => {
  const c = toCode(phone, opts);
  c.text(otp);
  c.text("haan");
  return c;
};

describe("TEST_PLAN E2E scenarios", () => {
  it("E2E-01 start call plays the greeting", () => {
    const c = call("TEST-0001");
    expect(c.send({ type: "START_CALL" })).toEqual([]);
    expect(c.send({ type: "CONNECTED" })).toEqual(["M01"]);
    expect(c.session.state).toBe("AWAITING_INTENT");
  });

  it("E2E-02 asking about payment requests the code", () => {
    const c = start();
    expect(c.text("Mo Kisan tanka asila ki?")).toEqual(["M02"]);
    expect(c.session.state).toBe("OTP_REQUESTED");
  });

  it("E2E-03 a correct code is read back, then confirmed into the lookup", () => {
    const c = toCode();
    expect(c.text("chari sata dui naa")).toEqual(["M03"]);
    expect(c.heard.at(-1)).toEqual({ messageId: "M03", params: { digits: "4729" } });
    expect(c.text("haan")).toEqual(["M05"]);
    expect(c.session.log.some((e) => e.to === "RESULT_NATIONAL")).toBe(true);
  });

  it("E2E-04 a paid record speaks the fixture's exact amount and date", () => {
    const c = verified("TEST-0002", "3816");
    expect(c.heard.at(-1)).toEqual({ messageId: "M04", params: { schemeId: "national", amount: "2000", date: "2026-11-03", bank: "5678" } });
    const shown = renderMessage(c.heard.at(-1)!, "or");
    expect(shown.english).toBe("₹2,000 from PM-KISAN reached your bank account on 3 November 2026. Account ending 5678.");
  });

  it.each([
    ["E2E-05 eKYC pending", "TEST-0001", "4729", "M05"],
    ["E2E-06 land pending", "TEST-0003", "5092", "M06"],
    ["E2E-07 Aadhaar-bank pending", "TEST-0004", "6640", "M07"],
    ["E2E-08 not released", "TEST-0005", "1357", "M08"],
  ] as const)("%s", (_, phone, otp, id) => {
    const c = verified(phone, otp);
    expect(c.heard.at(-1)?.messageId).toBe(id);
  });

  it("E2E-09 an unknown caller hears 'not found' and the call ends, with no code asked", () => {
    const c = start(UNREGISTERED_PHONE);
    expect(c.text("Mo Kisan tanka asila ki?")).toEqual(["M09", "M14"]);
    expect(c.session.state).toBe("ENDED");
  });

  it("E2E-10 a wrong code twice: M16, then M17 and the call ends without any lookup", () => {
    const c = toCode();
    c.text("1111");
    expect(c.text("haan")).toEqual(["M16"]);
    c.text("2222");
    expect(c.text("haan")).toEqual(["M17"]);
    expect(c.session.state).toBe("ENDED");
    expect(c.session.results).toBeNull();
  });

  it("E2E-11 low confidence twice: repeat request, then the keypad is offered", () => {
    const c = start();
    expect(c.text("kisan tanka", 0.31)).toEqual(["M11"]);
    expect(c.session.keypadEnabled).toBe(false);
    expect(c.text("kisan tanka", 0.28)).toEqual(["M11", "M12"]);
    expect(c.session.keypadEnabled).toBe(true);
    expect(c.session.state).toBe("AWAITING_INTENT"); // a low-confidence question is never acted on
  });

  it("E2E-12 a third recognition failure ends the call safely", () => {
    const c = start();
    c.text("x", 0.2);
    c.text("x", 0.2);
    expect(c.text("x", 0.2)).toEqual(["M19"]);
    expect(c.session.state).toBe("ENDED");
  });

  it("E2E-13 repeat replays the same message without advancing", () => {
    const c = toCode();
    c.text("4729");
    expect(c.text("puni kuha")).toEqual(["M03"]);
    expect(c.session.state).toBe("OTP_CONFIRMATION");
    expect(c.send({ type: "KEY", key: "*" })).toEqual(["M03"]);
  });

  it("E2E-14 changing language replays the same meaning in the selected language", () => {
    const c = toCode();
    expect(c.send({ type: "SET_LANGUAGE", language: "or-sambalpuri" })).toEqual(["M02"]);
    expect(c.session.language).toBe("or-sambalpuri");
    expect(c.session.state).toBe("OTP_REQUESTED");
    expect(c.text("bhasa")).toEqual(["M02"]); // spoken request toggles back
    expect(c.session.language).toBe("or");
  });

  it("E2E-15 data unavailable: M15, and no result is guessed", () => {
    const c = verified("TEST-0001", "4729", { outage: true });
    expect(c.heard.slice(-2).map((u) => u.messageId)).toEqual(["M15", "M14"]);
    expect(c.session.results).toBeNull();
    expect(c.session.state).toBe("ENDED");
    expect(c.session.log.at(-1)?.note).toBe("via DATA_UNAVAILABLE");
  });

  it("E2E-16 missing audio and missing text are reported, never filled from another language", () => {
    for (const lang of ["or", "or-sambalpuri"] as const) expect(renderMessage({ messageId: "M01" }, lang).audioPath).toBeNull();
    expect(renderMessage({ messageId: "M01" }, "or-sambalpuri").text).toBeNull();
  });

  it("E2E-17 ending the call mid-step stops the conversation", () => {
    const c = toCode();
    expect(c.send({ type: "END_CALL" })).toEqual([]);
    expect(c.session.state).toBe("ENDED");
    expect(c.text("4729")).toEqual([]); // nothing is processed after the call ends
  });

  it("E2E-18 a new session starts clean", () => {
    const c = verified();
    const fresh = call("TEST-0001");
    expect(fresh.session.state).toBe("IDLE");
    expect(fresh.session.results).toBeNull();
    expect(c.session.id).toBe(fresh.session.id); // same test id; state is per session object
  });
});

describe("full journey and guards", () => {
  it("results, callback and goodbye in order", () => {
    const c = verified();
    expect(c.send({ type: "CONTINUE" })).toEqual(["M04"]); // state scheme
    expect(c.send({ type: "CONTINUE" })).toEqual(["M10"]);
    expect(c.text("haan")).toEqual(["M18", "M14"]);
    expect(c.session.callbackPreference).toBe(true);
    expect(c.session.state).toBe("ENDED");
  });

  it("a farmer with only the national scheme goes straight to the callback offer", () => {
    const c = verified("TEST-0005", "1357");
    expect(c.send({ type: "CONTINUE" })).toEqual(["M10"]);
  });

  it("there is no way to reach a payment result without the code", () => {
    const c = start();
    expect(c.text("haan")).toEqual(["M11"]); // yes means nothing before a question
    c.send({ type: "CONTINUE" });
    expect(c.session.results).toBeNull();
    expect(c.send({ type: "KEY", key: "1" })).toEqual(["M02"]);
    expect(c.session.results).toBeNull();
  });

  it("keypad entry: four digits are read back, 1 confirms", () => {
    const c = toCode();
    for (const k of "472") expect(c.send({ type: "KEY", key: k })).toEqual([]);
    expect(c.send({ type: "KEY", key: "9" })).toEqual(["M03"]);
    expect(c.send({ type: "KEY", key: "1" })).toEqual(["M05"]);
  });

  it("an ambiguous spoken code is asked again, not guessed", () => {
    const c = toCode();
    expect(c.text("chari sata dui na")).toEqual(["M11"]);
    expect(c.session.state).toBe("OTP_REQUESTED");
  });

  it("silence: the prompt is repeated once, then the call ends politely", () => {
    const c = start();
    expect(c.send({ type: "SILENCE" })).toEqual(["M01"]);
    expect(c.send({ type: "SILENCE" })).toEqual(["M14"]);
    expect(c.session.state).toBe("ENDED");
  });

  it("an out-of-scope question is explained and the call carries on", () => {
    const c = start();
    expect(c.text("What will the weather be tomorrow?")).toEqual(["M13"]);
    expect(c.text("kisan tanka asila?")).toEqual(["M02"]);
  });

  it("the event log never contains the code", () => {
    const c = verified();
    const log = JSON.stringify(c.session.log);
    expect(log).not.toContain("4729");
    expect(log).toContain("code redacted");
  });

  it("the same input always gives the same result", () => {
    const run = () => verified("TEST-0004", "6640").heard.map((u: Utterance) => u.messageId as MessageId);
    expect(run()).toEqual(run());
  });
});
