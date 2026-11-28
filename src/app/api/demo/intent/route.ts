import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, readJson } from "@/lib/api";
import { dispatch, getSession, rendered } from "@/lib/session-store";
import { parseIntent } from "@/domain/intents/intentParser";

const body = z.object({
  sessionId: z.string().max(64),
  input: z.string().max(500),
  inputMode: z.enum(["transcript", "voice", "keypad"]),
  confidence: z.number().min(0).max(1).nullable().optional(),
});

// POST /api/demo/intent: process a typed or recognised utterance (docs/API_CONTRACTS.md §2)
export async function POST(req: Request) {
  const input = await readJson(req, body);
  if (input instanceof NextResponse) return input;
  if (!getSession(input.sessionId)) return apiError("SESSION_NOT_FOUND", "Start a session first.", 404);
  const { intent, normalisedText } = parseIntent(input.input);
  const step = dispatch(input.sessionId, { type: "INPUT", text: input.input, mode: input.inputMode, confidence: input.confidence ?? null });
  return NextResponse.json({
    intent,
    normalisedText,
    nextState: step.session.state,
    messageIds: step.say.map((u) => u.messageId),
    messages: rendered(step.say, step.session.language),
  });
}
