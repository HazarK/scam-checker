// Eval runner: compares the rules-only baseline, open models on Nebius Token Factory, and a closed model.
// Usage: npx tsx eval/run.ts [--only nebius-large,openai] [--limit 20]
// Needs NEBIUS_API_KEY (and OPENAI_API_KEY for the closed baseline). Writes eval/results.json.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { collectSignals } from "../src/lib/signals";
import { rulesVerdict, ratingFloor, maxRating } from "../src/lib/rules";
import { buildUserPrompt, callModel, isConfigured, providers, type ProviderId } from "../src/lib/llm";
import { maskPersonalData } from "../src/lib/mask";
import type { Rating } from "../src/lib/types";

interface Case { id: string; label: "scam" | "legit"; kind: string; text: string }
type SetupId = "rules" | ProviderId;

const args = process.argv.slice(2);
const only = args.includes("--only") ? args[args.indexOf("--only") + 1].split(",") : null;
const limit = args.includes("--limit") ? Number(args[args.indexOf("--limit") + 1]) : Infinity;

const dataset: Case[] = JSON.parse(readFileSync(join(__dirname, "dataset.json"), "utf8")).slice(0, limit);
const setups: SetupId[] = (["rules", "nebius-small", "nebius-large", "openai", "openai-legacy"] as SetupId[]).filter(
  (s) => (!only || only.includes(s)) && (s === "rules" || isConfigured(s as ProviderId)),
);

interface Row { id: string; label: string; rating: Rating; flagged: boolean; correct: boolean; latencyMs: number; costUsd: number; error?: string; reasons?: string[] }

async function runCase(setup: SetupId, c: Case): Promise<Row> {
  // network:false keeps runs reproducible (no live domain-age or page fetch for made-up domains).
  const report = await collectSignals(c.text, { network: false });
  const t0 = Date.now();
  let rating: Rating;
  let costUsd = 0;
  let reasons: string[] = [];
  let error: string | undefined;
  if (setup === "rules") {
    const v = rulesVerdict(report.signals, report.links.length > 0);
    rating = v.rating;
    reasons = v.reasons;
  } else {
    try {
      const r = await callModel(setup, buildUserPrompt(maskPersonalData(c.text), report.signals, { mode: "message" }), 30000);
      rating = maxRating(r.rating, ratingFloor(report.signals)); // same guardrail as production
      costUsd = r.costUsd;
      reasons = r.reasons;
    } catch (e) {
      error = (e as Error).message;
      rating = "medium";
    }
  }
  const latencyMs = Date.now() - t0;
  const flagged = rating !== "low";
  return { id: c.id, label: c.label, rating, flagged, correct: flagged === (c.label === "scam"), latencyMs, costUsd, error, reasons };
}

async function pool<T, R>(items: T[], n: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]); } }));
  return out;
}

const pct = (a: number, b: number) => (b ? Math.round((1000 * a) / b) / 10 : 0);
const quant = (xs: number[], q: number) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : 0; };

async function main() {
  const cfg = providers();
  const summary = [];
  const details: Record<string, Row[]> = {};
  for (const s of setups) {
    process.stdout.write(`Running ${s} on ${dataset.length} cases... `);
    const rows = await pool(dataset, s === "rules" ? 16 : 4, (c) => runCase(s, c));
    details[s] = rows;
    const scams = rows.filter((r) => r.label === "scam");
    const legit = rows.filter((r) => r.label === "legit");
    const modelLat = rows.filter((r) => !r.error).map((r) => r.latencyMs);
    const row = {
      setup: s,
      label: s === "rules" ? "Rules only (no AI)" : cfg[s as ProviderId].label,
      model: s === "rules" ? "-" : cfg[s as ProviderId].model,
      cases: rows.length,
      accuracy: pct(rows.filter((r) => r.correct).length, rows.length),
      scamsCaught: pct(scams.filter((r) => r.flagged).length, scams.length),
      falseAlarms: pct(legit.filter((r) => r.flagged).length, legit.length),
      medianLatencyMs: quant(modelLat, 0.5),
      p90LatencyMs: quant(modelLat, 0.9),
      costPer1000Usd: Math.round((rows.reduce((a, r) => a + r.costUsd, 0) / rows.length) * 1000 * 10000) / 10000,
      errors: rows.filter((r) => r.error).length,
    };
    summary.push(row);
    console.log(`accuracy ${row.accuracy}%, caught ${row.scamsCaught}%, false alarms ${row.falseAlarms}%, median ${row.medianLatencyMs}ms, $${row.costPer1000Usd}/1k`);
  }
  const out = { generatedAt: new Date().toISOString(), datasetSize: dataset.length, summary, details };
  writeFileSync(join(__dirname, "results.json"), JSON.stringify(out, null, 2));
  console.log("Wrote eval/results.json");
}

main().catch((e) => { console.error(e); process.exit(1); });
