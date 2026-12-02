// URL database (Supabase). Stores only the site address, rating, reasons and date.
// Never stores the pasted message. Optional: if not configured, everything still works.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Verdict } from "./types";

const MAX_AGE_DAYS = 7;
let client: SupabaseClient | null | undefined;

function db(): SupabaseClient | null {
  if (client !== undefined) return client;
  const url = process.env.SUPABASE_URL?.trim().replace(/[\s,]+$/, "");
  const key = process.env.SUPABASE_SERVICE_KEY?.trim().replace(/[\s,]+$/, "");
  client = url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;
  return client;
}

export async function getCached(url: string): Promise<Verdict | null> {
  const c = db();
  if (!c) return null;
  try {
    const { data, error } = await c.from("url_checks").select("*").eq("url", url).maybeSingle();
    if (error) console.error("db read failed", error.code, error.message);
    if (!data) return null;
    const ageDays = (Date.now() - new Date(data.last_reviewed_at).getTime()) / 86_400_000;
    if (ageDays > MAX_AGE_DAYS) return null;
    return {
      rating: data.rating,
      headline: data.headline,
      reasons: data.reasons ?? [],
      steps: data.steps ?? [],
      scamType: data.scam_type ?? undefined,
      model: data.model ?? undefined,
      source: "cache",
      checkedAt: data.last_reviewed_at,
    };
  } catch {
    return null;
  }
}

export async function saveVerdict(url: string, domain: string, v: Verdict): Promise<void> {
  const c = db();
  if (!c) return;
  try {
    const { data: existing } = await c.from("url_checks").select("check_count").eq("url", url).maybeSingle();
    const { error } = await c.from("url_checks").upsert({
      url,
      domain,
      rating: v.rating,
      headline: v.headline,
      reasons: v.reasons,
      steps: v.steps,
      scam_type: v.scamType ?? null,
      model: v.model ?? v.source,
      last_reviewed_at: new Date().toISOString(),
      check_count: (existing?.check_count ?? 0) + 1,
    });
    if (error) console.error("db write failed", error.code, error.message);
  } catch {
    /* never fail a check because of the database */
  }
}

export async function recentFlagged(limit = 10): Promise<{ domain: string; rating: string; last_reviewed_at: string }[]> {
  const c = db();
  if (!c) return [];
  try {
    const { data } = await c
      .from("url_checks")
      .select("domain, rating, last_reviewed_at")
      .eq("rating", "high")
      .order("last_reviewed_at", { ascending: false })
      .limit(limit);
    return data ?? [];
  } catch {
    return [];
  }
}

// Health check for the database, without exposing any keys.
export async function dbHealth(): Promise<{ configured: boolean; keyType?: string; ok?: boolean; error?: string }> {
  const key = process.env.SUPABASE_SERVICE_KEY?.trim().replace(/[\s,]+$/, "") || "";
  const keyType = key.startsWith("sb_secret_") ? "secret" : key.startsWith("sb_publishable_") ? "publishable" : key ? "other" : undefined;
  const c = db();
  if (!c) return { configured: false, keyType };
  const { error, status } = await c.from("url_checks").select("url").limit(1);
  return { configured: true, keyType, ok: !error, error: error ? `${status} ${error.code ?? ""} ${error.message} ${error.hint ?? ""}`.trim() : undefined };
}
