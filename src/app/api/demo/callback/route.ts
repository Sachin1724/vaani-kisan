import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, readJson } from "@/lib/api";
import { dispatch, getSession } from "@/lib/session-store";

const body = z.object({ sessionId: z.string().max(64), wantsCallback: z.boolean() });

// POST /api/demo/callback (docs/API_CONTRACTS.md §5). ADR-006: only a simulated preference is saved;
// no call is ever scheduled.
export async function POST(req: Request) {
  const input = await readJson(req, body);
  if (input instanceof NextResponse) return input;
  const session = getSession(input.sessionId);
  if (!session) return apiError("SESSION_NOT_FOUND", "Start a session first.", 404);
  // results are read one by one; skip to the offer, which only exists after verified results
  for (let i = 0; i < 3 && getSession(input.sessionId)!.state.startsWith("RESULT_"); i++) dispatch(input.sessionId, { type: "CONTINUE" });
  if (getSession(input.sessionId)!.state !== "CALLBACK_OFFER") {
    return apiError("INVALID_STATE", "A callback can only be offered after the payment result.", 409);
  }
  dispatch(input.sessionId, { type: "INPUT", text: input.wantsCallback ? "yes" : "no", mode: "keypad", confidence: null });
  return NextResponse.json({ saved: input.wantsCallback, mode: "SIMULATED" });
}
