import { NextResponse } from "next/server";
import { z } from "zod";
import { apiError, readJson } from "@/lib/api";
import { LANGUAGES } from "@/data/languages/registry";
import type { LanguageCode } from "@/types";
import { openSession, phoneForFarmerId, rendered } from "@/lib/session-store";

const body = z.object({ farmerId: z.string().max(64), language: z.enum(LANGUAGES.map((l) => l.code) as [LanguageCode, ...LanguageCode[]]) });

// POST /api/demo/session: start a simulated call (docs/API_CONTRACTS.md §1)
export async function POST(req: Request) {
  const input = await readJson(req, body);
  if (input instanceof NextResponse) return input;
  const phone = phoneForFarmerId(input.farmerId);
  if (!phone) return apiError("FARMER_NOT_FOUND", "No demo profile with that ID. Use a demo-farmer-00x ID or 'unregistered'.", 404);
  const { session, said } = openSession(phone, input.language);
  return NextResponse.json({ sessionId: session.id, state: session.state, messages: rendered(said, session.language) });
}
