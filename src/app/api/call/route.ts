import { NextResponse } from "next/server";
import { analyzeCall, type CallAnswers } from "@/lib/analyze";
import { reserveAi } from "@/lib/limits";

export const runtime = "nodejs";
export const maxDuration = 30;

const KEYS: (keyof CallAnswers)[] = ["money", "secret", "authority", "rush", "code", "remote", "family"];

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const answers: CallAnswers = {};
  for (const k of KEYS) answers[k] = body.answers?.[k] === true;
  const note = typeof body.note === "string" ? body.note.slice(0, 1000) : "";
  const limited = await reserveAi(req, "call");
  const v = await analyzeCall(answers, note, body.hungUp === true, !limited);
  return NextResponse.json(limited ? { ...v, limited } : v);
}
