import { NextResponse } from "next/server";
import { analyzeMessage } from "@/lib/analyze";
import { reserveAi } from "@/lib/limits";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const input = typeof body.input === "string" ? body.input.trim().slice(0, 4000) : "";
  if (!input) return NextResponse.json({ error: "Please paste a message or link." }, { status: 400 });
  const limited = await reserveAi(req, "check");
  const verdict = await analyzeMessage(input, !limited);
  return NextResponse.json(limited ? { ...verdict, limited } : verdict);
}
