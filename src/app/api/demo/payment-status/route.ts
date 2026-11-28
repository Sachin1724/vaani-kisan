import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { getSession } from "@/lib/session-store";
import type { PaymentResult } from "@/types";

const shape = (r: PaymentResult) => ({
  status: r.scheme.status,
  messageId: r.messageId,
  ...(r.scheme.status === "PAID" ? { amount: r.scheme.amount, paidAt: r.scheme.paidAt } : {}),
});

// GET /api/demo/payment-status?sessionId=... (docs/API_CONTRACTS.md §4). Only after verification.
export async function GET(req: Request) {
  const sessionId = new URL(req.url).searchParams.get("sessionId") ?? "";
  const session = getSession(sessionId);
  if (!session) return apiError("SESSION_NOT_FOUND", "Start a session first.", 404);
  if (!session.results) return apiError("INVALID_STATE", "Verify the code before reading payment status.", 409);
  return NextResponse.json({
    nationalScheme: shape(session.results.national),
    ...(session.results.state ? { stateScheme: shape(session.results.state) } : {}),
  });
}
