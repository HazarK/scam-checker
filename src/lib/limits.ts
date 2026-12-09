// Cost guardrails for AI calls: a per-person hourly limit and a daily cap for the whole site.
// When a limit is hit, checks still work: they fall back to the rules-only verdict (no AI, no cost).
//
// Counts live in Supabase (table usage_counters, function bump_usage in supabase/schema.sql), so they
// hold across all serverless instances. If Supabase isn't set up, a per-instance in-memory counter is
// used instead: weaker, but still a limit.
//
// Privacy: we never store an IP address. The person key is a salted SHA-256 hash of it, kept for at most 2 days.
import { createHash } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const clean = (v?: string) => v?.trim().replace(/[\s,]+$/, "") || undefined;
const num = (v: string | undefined, d: number) => {
  const n = Number(clean(v));
  return Number.isFinite(n) && n >= 0 ? n : d;
};

// Units roughly match AI calls: a message check can make 2 (verdict + follow-up questions),
// a picture check up to 4 (reading the picture, a fallback reader, verdict, questions).
export const UNITS = { check: 2, refine: 1, call: 1, image: 4 } as const;
export type LimitedAction = keyof typeof UNITS;
export type LimitReason = "person" | "daily";

export function limits() {
  return {
    perPersonPerHour: num(process.env.AI_LIMIT_PER_PERSON_PER_HOUR, 30),
    dailyCap: num(process.env.AI_DAILY_CAP, 1000),
  };
}

let client: SupabaseClient | null | undefined;
function db(): SupabaseClient | null {
  if (client !== undefined) return client;
  const url = clean(process.env.SUPABASE_URL);
  const key = clean(process.env.SUPABASE_SERVICE_KEY);
  client = url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;
  return client;
}

// Fallback when the database is missing or fails. Resets when the instance restarts.
const memory = new Map<string, number>();
function bumpMemory(key: string, amount: number): number {
  if (memory.size > 10_000) memory.clear();
  const n = (memory.get(key) ?? 0) + amount;
  memory.set(key, n);
  return n;
}

async function bump(key: string, windowStart: string, amount: number): Promise<number> {
  const c = db();
  if (c) {
    try {
      const { data, error } = await c.rpc("bump_usage", { p_key: key, p_window: windowStart, p_amount: amount });
      if (!error && typeof data === "number") return data;
      if (error) console.error("usage counter failed, using memory", error.code, error.message);
    } catch (e) {
      console.error("usage counter failed, using memory", (e as Error).message);
    }
  }
  return bumpMemory(`${key}|${windowStart}`, amount);
}

export function personKey(req: Request): string {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    "unknown";
  const salt = clean(process.env.RATE_LIMIT_SALT) || "checkfirst";
  return "p:" + createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 32);
}

const hourStart = (d = new Date()) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCHours())).toISOString();
const dayStart = (d = new Date()) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())).toISOString();

// Reserve AI units for one request. Returns null if AI may be used, or the reason it may not.
export async function reserveAi(req: Request, action: LimitedAction): Promise<LimitReason | null> {
  const { perPersonPerHour, dailyCap } = limits();
  const units = UNITS[action];
  if (perPersonPerHour > 0) {
    const used = await bump(personKey(req), hourStart(), units);
    if (used > perPersonPerHour) return "person";
  }
  if (dailyCap > 0) {
    const used = await bump("global", dayStart(), units);
    if (used > dailyCap) return "daily";
  }
  return null;
}

// For /api/health: how much of today's cap is used (no personal data).
export async function usageToday(): Promise<{ used?: number; cap: number; perPersonPerHour: number; store: "database" | "memory" }> {
  const { perPersonPerHour, dailyCap } = limits();
  const c = db();
  if (c) {
    const { data, error } = await c.from("usage_counters").select("count").eq("key", "global").eq("window_start", dayStart()).maybeSingle();
    if (!error) return { used: data?.count ?? 0, cap: dailyCap, perPersonPerHour, store: "database" };
  }
  return { used: memory.get(`global|${dayStart()}`) ?? 0, cap: dailyCap, perPersonPerHour, store: "memory" };
}
