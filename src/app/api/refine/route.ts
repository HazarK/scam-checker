import { NextResponse } from "next/server";
import { cleanAnswers, refineWithAnswers } from "@/lib/followup";
import { reserveAi } from "@/lib/limits";

export const runtime = "nodejs";
export const maxDuration = 30;

// Check again with the person's yes/no answers. Nothing is stored (answers never go to the URL cache).
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const input = typeof body.input === "string" ? body.input.trim().slice(0, 4000) : "";
  if (!input) return NextResponse.json({ error: "Something went wrong. Please check the message again." }, { status: 400 });
  const answers = cleanAnswers(body.answers);
  const before = ["low", "medium", "high"].includes(body.before) ? body.before : undefined;
  const limited = await reserveAi(req, "refine");
  const v = await refineWithAnswers(input, answers, { ai: !limited });
  return NextResponse.json({ ...v, before, ...(limited ? { limited } : {}) });
}
