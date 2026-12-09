import { NextResponse } from "next/server";
import { analyzeMessage } from "@/lib/analyze";
import { readImage, readingToInput, validImageDataUrl } from "@/lib/vision";
import { reserveAi } from "@/lib/limits";

export const runtime = "nodejs";
export const maxDuration = 60;

// Screenshot check: read the picture with an open vision model, then run the normal message check.
// The picture is not stored anywhere.
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  if (!validImageDataUrl(body.image)) {
    return NextResponse.json({ error: "Please choose a picture (a screenshot of the message or website)." }, { status: 400 });
  }
  // Reading a picture needs the AI, so there is no rules-only fallback: ask for the text instead.
  const limited = await reserveAi(req, "image");
  if (limited) {
    const why = limited === "daily" ? "Picture checks are paused for today." : "You have done many checks in a short time, so picture checks are paused for an hour.";
    return NextResponse.json({ error: `${why} Please paste the text of the message instead.`, limited }, { status: 429 });
  }
  let reading;
  try {
    reading = await readImage(body.image);
  } catch (e) {
    console.error("readImage", (e as Error).message);
    return NextResponse.json({ error: "Sorry, we could not read this picture. Please try again, or paste the text instead." }, { status: 502 });
  }
  const input = readingToInput(reading).slice(0, 4000);
  if (!reading.text) {
    return NextResponse.json({ error: "We could not find any text in this picture. Please take a screenshot of the message itself." }, { status: 422 });
  }
  const verdict = await analyzeMessage(input);
  return NextResponse.json({ ...verdict, readText: input, visionModel: reading.model, visionMs: reading.latencyMs });
}
