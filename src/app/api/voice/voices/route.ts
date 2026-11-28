import { NextResponse } from "next/server";
import { apiError } from "@/lib/api";
import { listVoices, StudioUnavailable } from "@/providers/voice/studio";

// GET /api/voice/voices: the saved voices in Vaani Studio that Vaani Kisan can speak with.
export async function GET() {
  try {
    return NextResponse.json({ voices: await listVoices() });
  } catch (err) {
    return apiError("AUDIO_ASSET_MISSING", err instanceof StudioUnavailable ? err.message : "Vaani Studio is unavailable.", 503);
  }
}
