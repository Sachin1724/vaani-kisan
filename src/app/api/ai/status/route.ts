import { NextResponse } from "next/server";
import { aiConfig } from "@/providers/ai/gemini";

// GET /api/ai/status: whether AI understanding and phrasing are available. Never returns the key.
export function GET() {
  return NextResponse.json(aiConfig());
}
