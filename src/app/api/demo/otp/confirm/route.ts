import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, readJson } from "@/lib/api";
import { dispatch, getSession } from "@/lib/session-store";

const body = z.object({ sessionId: z.string().max(64), digits: z.string(), confirmed: z.boolean() });

// POST /api/demo/otp/confirm (docs/API_CONTRACTS.md §3). The body is never logged.
export async function POST(req: Request) {
  const input = await readJson(req, body);
  if (input instanceof NextResponse) return input;
  const session = getSession(input.sessionId);
  if (!session) return apiError("SESSION_NOT_FOUND", "Start a session first.", 404);
  if (!/^\d{4}$/.test(input.digits)) return apiError("INVALID_OTP_FORMAT", "The code must be exactly four digits.", 400);
  if (session.state !== "OTP_REQUESTED" && session.state !== "OTP_CAPTURED") {
    return apiError("INVALID_STATE", `A code is not expected in state ${session.state}.`, 409);
  }
  dispatch(input.sessionId, { type: "INPUT", text: input.digits, mode: "keypad", confidence: null });
  const step = dispatch(input.sessionId, { type: "INPUT", text: input.confirmed ? "yes" : "no", mode: "keypad", confidence: null });
  const verified = step.session.results !== null;
  if (!verified && input.confirmed) {
    const exhausted = step.session.state === "ENDED";
    return apiError(exhausted ? "OTP_ATTEMPTS_EXHAUSTED" : "OTP_MISMATCH", exhausted ? "Too many wrong codes; the call has ended." : "That code doesn't match.", 401, !exhausted);
  }
  return NextResponse.json({ verified, nextState: step.session.state });
}
