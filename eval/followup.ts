// Follow-up question eval: how many unsure (amber) results become correct after the person's yes/no answers?
// Usage: npx tsx eval/followup.ts [--images]   (--images also runs the 15 demo screenshots through the vision model)
// Each case has the truth and the answers a person in that situation would give. Questions the model picks
// but the case has no answer for are answered "I don't know". Writes eval/followup-results.json.
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { collectSignals } from "../src/lib/signals";
import { ratingFloor, maxRating } from "../src/lib/rules";
import { buildUserPrompt, callModel } from "../src/lib/llm";
import { maskPersonalData } from "../src/lib/mask";
import { pickQuestions, refineWithAnswers, shouldAsk, type Answer, type QuestionId } from "../src/lib/followup";
import { readImage, readingToInput } from "../src/lib/vision";
import type { Rating } from "../src/lib/types";

interface Case { id: string; truth: "scam" | "legit"; text: string; answers: Partial<Record<QuestionId, Answer>>; source?: string; image?: string }

const SCAM_ANSWERS: Case["answers"] = { know_sender: "no", expected: "no", met_person: "no", entered_contest: "no", asked_code: "no", already_acted: "no" };
const LEGIT_ANSWERS: Case["answers"] = { know_sender: "yes", expected: "yes", met_person: "yes", asked_money: "no", asked_code: "no", already_acted: "no" };

function demoCases(): Case[] {
  const dir = "/mnt/project-files/demo-screenshots/";
  const md = readFileSync(join(dir, "README.md"), "utf8");
  const out: Case[] = [];
  for (const part of md.split(/\n## /).slice(1)) {
    const n = part.match(/^(\d+)\./)?.[1];
    const text = part.match(/```\n([\s\S]*?)```/)?.[1]?.trim();
    const expected = /\*\*Expected verdict:\*\* (High|Low)/.exec(part)?.[1];
    if (!n || !text || !expected) continue;
    const truth = expected === "High" ? "scam" : "legit";
    const asksMoney = /\b(pay|send|transfer|deposit|fee|gift cards?|zahlen|gebühr|bargeld)\b/i.test(text);
    const answers = truth === "scam" ? { ...SCAM_ANSWERS, asked_money: (asksMoney ? "yes" : "no") as Answer } : LEGIT_ANSWERS;
    const image = readdirSync(dir).find((f) => f.startsWith(n.padStart(2, "0") + "-"));
    out.push({ id: `demo-${n.padStart(2, "0")}`, truth, text, answers, source: "demo", image: image && join(dir, image) });
  }
  return out;
}

async function initial(text: string): Promise<{ rating: Rating; signals: Awaited<ReturnType<typeof collectSignals>>["signals"] }> {
  const report = await collectSignals(text, { network: false });
  const r = await callModel("nebius-large", buildUserPrompt(maskPersonalData(text), report.signals, { mode: "message" }), 30000);
  return { rating: maxRating(r.rating, ratingFloor(report.signals)), signals: report.signals };
}

const target = (c: Case): Rating => (c.truth === "scam" ? "high" : "low");

async function runCase(c: Case) {
  const first = await initial(c.text);
  let after = first.rating;
  let asked: string[] = [];
  let given: Record<string, Answer> = {};
  if (shouldAsk(first.rating, c.text)) {
    const qs = await pickQuestions(c.text, first.signals);
    asked = qs.map((q) => q.id);
    given = Object.fromEntries(qs.map((q) => [q.id, c.answers[q.id] ?? "unknown"]));
    after = (await refineWithAnswers(c.text, given, { network: false })).rating;
  }
  return { id: c.id, truth: c.truth, before: first.rating, after, asked, given, correctBefore: first.rating === target(c), correctAfter: after === target(c) };
}

async function pool<T, R>(items: T[], n: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]).catch((e) => ({ id: (items[k] as Case).id, error: String(e) }) as R); } }));
  return out;
}

function summarise(name: string, rows: Awaited<ReturnType<typeof runCase>>[]) {
  const ok = rows.filter((r) => !("error" in r));
  const unsure = ok.filter((r) => r.before === "medium");
  const s = {
    set: name,
    cases: ok.length,
    correctBefore: ok.filter((r) => r.correctBefore).length,
    amberBefore: unsure.length,
    amberNowCorrect: unsure.filter((r) => r.correctAfter).length,
    askedOnGreen: ok.filter((r) => r.before === "low" && r.asked.length).length,
    greenFixed: ok.filter((r) => r.before === "low" && !r.correctBefore && r.correctAfter).length,
    amberStillAmber: unsure.filter((r) => r.after === "medium").length,
    amberNowWrong: unsure.filter((r) => r.after !== "medium" && !r.correctAfter).length,
    correctAfter: ok.filter((r) => r.correctAfter).length,
    scamsMissedAfter: ok.filter((r) => r.truth === "scam" && r.after === "low").length,
  };
  console.log(`\n${name}: ${s.cases} cases. Clear and correct before: ${s.correctBefore}. Amber before: ${s.amberBefore}. ` +
    `After answers: ${s.amberNowCorrect} became correct, ${s.amberStillAmber} still amber, ${s.amberNowWrong} wrong. Correct overall: ${s.correctBefore} -> ${s.correctAfter}. Scams rated green after: ${s.scamsMissedAfter}. Green results that asked about a money request: ${s.askedOnGreen} (${s.greenFixed} fixed).`);
  for (const r of ok) console.log(`  ${r.id.padEnd(30)} ${r.truth.padEnd(5)} ${r.before.padEnd(6)} -> ${r.after.padEnd(6)} ${r.asked.map((q) => `${q}=${r.given[q]}`).join(", ")}`);
  for (const r of rows.filter((r) => "error" in r)) console.log("  ERROR", r);
  return s;
}

async function main() {
  const tricky: Case[] = JSON.parse(readFileSync(join(__dirname, "followup-cases.json"), "utf8"));
  const demo = existsSync("/mnt/project-files/demo-screenshots/README.md") ? demoCases() : [];
  const out: Record<string, unknown> = { ranAt: new Date().toISOString() };
  const rowsT = await pool(tricky, 4, runCase);
  const rowsD = await pool(demo, 4, runCase);
  out.summary = [summarise("'It depends' messages", rowsT), summarise("Demo messages (pasted text)", rowsD)];
  out.rows = { tricky: rowsT, demo: rowsD };
  if (process.argv.includes("--images")) {
    console.log("\nReading screenshots...");
    const imgCases = await pool(demo.filter((c) => c.image), 3, async (c) => {
      const b = readFileSync(c.image!);
      const reading = await readImage(`data:image/png;base64,${b.toString("base64")}`);
      return { ...c, id: c.id + "-img", text: readingToInput(reading).slice(0, 4000) };
    });
    const rowsI = await pool(imgCases.filter((c) => c && c.text), 4, runCase);
    (out.summary as unknown[]).push(summarise("Demo screenshots (vision)", rowsI));
    (out.rows as Record<string, unknown>).images = rowsI;
  }
  writeFileSync(join(__dirname, "followup-results.json"), JSON.stringify(out, null, 2));
}
main();
