import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { getServerSpeechProvider } from "@/providers/speech/server";
import { SpeechProviderUnavailable } from "@/providers/speech/types";

const MAX_AUDIO_BYTES = 2 * 1024 * 1024; // about a minute of 16 kHz mono

// POST /api/speech/transcribe: optional live mode (docs/API_CONTRACTS.md §6)
export async function POST(req: Request) {
  if (Number(req.headers.get("content-length") ?? 0) > MAX_AUDIO_BYTES) return apiError("PAYLOAD_TOO_LARGE", "Audio is too long.", 413);
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return apiError("INVALID_REQUEST", "Send multipart form data with an 'audio' file.", 400);
  }
  const audio = form.get("audio");
  if (!(audio instanceof Blob)) return apiError("INVALID_REQUEST", "Missing 'audio' file.", 400);
  if (audio.size > MAX_AUDIO_BYTES) return apiError("PAYLOAD_TOO_LARGE", "Audio is too long.", 413);
  const preferredLanguage = typeof form.get("preferredLanguage") === "string" ? String(form.get("preferredLanguage")) : undefined;
  try {
    const result = await getServerSpeechProvider().transcribe({ audio, preferredLanguage });
    return NextResponse.json(result); // raw audio is not stored
  } catch (err) {
    if (err instanceof SpeechProviderUnavailable) return apiError("SPEECH_PROVIDER_UNAVAILABLE", err.message, 503);
    return apiError("SPEECH_PROVIDER_UNAVAILABLE", "Speech recognition is temporarily unavailable.", 503);
  }
}
