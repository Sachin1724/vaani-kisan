import { NextResponse } from "next/server";
import type { z } from "zod";

// Error format from docs/API_CONTRACTS.md §7. No stack traces leave the server.
export type ErrorCode =
  | "SESSION_NOT_FOUND" | "INVALID_STATE" | "INVALID_REQUEST" | "INVALID_OTP_FORMAT" | "OTP_MISMATCH"
  | "OTP_ATTEMPTS_EXHAUSTED" | "FARMER_NOT_FOUND" | "SPEECH_PROVIDER_UNAVAILABLE" | "LANGUAGE_NOT_SUPPORTED"
  | "AUDIO_ASSET_MISSING" | "PAYMENT_DATA_UNAVAILABLE" | "PAYLOAD_TOO_LARGE";

export function apiError(code: ErrorCode, message: string, status: number, recoverable = true) {
  return NextResponse.json({ error: { code, message, recoverable } }, { status });
}

export async function readJson<T>(req: Request, schema: z.ZodType<T>, maxBytes = 4096): Promise<T | NextResponse> {
  const raw = await req.text();
  if (raw.length > maxBytes) return apiError("PAYLOAD_TOO_LARGE", "Request body is too large.", 413);
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return apiError("INVALID_REQUEST", "Body must be JSON.", 400);
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return apiError("INVALID_REQUEST", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "), 400);
  return parsed.data;
}
