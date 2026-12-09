import { NextResponse } from "next/server";
import { dbHealth } from "@/lib/db";
import { isConfigured, providers } from "@/lib/llm";
import { usageToday } from "@/lib/limits";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Reports what is configured, never the keys themselves.
export async function GET() {
  const p = providers();
  return NextResponse.json({
    model: { configured: isConfigured("nebius-large"), name: p["nebius-large"].model },
    db: await dbHealth(),
    aiUsageToday: await usageToday().catch(() => undefined),
  });
}
