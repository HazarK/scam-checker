import { collectSignals, extractLinks, textSignals, type Signal } from "./signals";
import { rulesVerdict, ratingFloor, maxRating, defaultSteps } from "./rules";
import { buildUserPrompt, callModel, isConfigured, type ProviderId } from "./llm";
import { maskPersonalData } from "./mask";
import { getCached, saveVerdict } from "./db";
import { HEADLINES, type Verdict } from "./types";
import { pickQuestions, shouldAsk } from "./followup";

const PRIMARY: ProviderId = (process.env.PRIMARY_PROVIDER as ProviderId) || "nebius-large";
// When the rules alone already say "high", skip the AI call: it saves cost and time, and in the eval every
// rules-"high" case was a real scam (55 of 55), while the AI sometimes rated one lower. Set to "false" to always ask the AI.
// German messages still go to the AI, because the rules' reasons and steps are written in English only.
const SKIP_AI_WHEN_RULES_HIGH = process.env.SKIP_AI_WHEN_RULES_HIGH?.trim().toLowerCase() !== "false";
export const looksGerman = (text: string) => /[äöüß]|\b(nicht|sie|und|der|die|das|ihr|ihre|bitte)\b/i.test(text);

async function withModel(input: string, signals: Signal[], hasLink: boolean, extra: Parameters<typeof buildUserPrompt>[2], ai = true): Promise<Verdict> {
  const t0 = Date.now();
  const mode = extra?.mode ?? "message";
  const fallback = rulesVerdict(signals, hasLink, mode);
  if (!ai || !isConfigured(PRIMARY)) return { ...fallback, latencyMs: Date.now() - t0 };
  if (SKIP_AI_WHEN_RULES_HIGH && fallback.rating === "high" && !looksGerman(input)) return { ...fallback, latencyMs: Date.now() - t0 };
  try {
    const r = await callModel(PRIMARY, buildUserPrompt(maskPersonalData(input), signals, extra));
    // Guardrail: hard facts can raise the rating, never lower it.
    const rating = maxRating(r.rating, ratingFloor(signals));
    const raised = rating !== r.rating;
    return {
      rating,
      headline: HEADLINES[rating],
      reasons: (raised ? fallback.reasons : r.reasons.length ? r.reasons : fallback.reasons).slice(0, 3),
      steps: (raised || !r.steps.length ? defaultSteps(rating, hasLink, mode) : r.steps).slice(0, 3),
      scamType: r.scamType,
      source: "model",
      model: r.model,
      latencyMs: Date.now() - t0,
    };
  } catch (e) {
    console.error("model call failed", (e as Error).message);
    return { ...fallback, latencyMs: Date.now() - t0 };
  }
}

// ai = false: rules-only verdict and questions, no model calls (used when a cost limit is hit).
export async function analyzeMessage(input: string, ai = true): Promise<Verdict> {
  const t0 = Date.now();
  // Look in the URL database first, before the slower live checks.
  const links = extractLinks(input);
  const onlyLink = links.length === 1 && input.trim().split(/\s+/).length === 1;
  if (onlyLink) {
    const cached = await getCached(links[0].url);
    if (cached) {
      const questions = cached.rating === "medium" ? await pickQuestions(input, [], ai) : undefined;
      return { ...cached, questions, latencyMs: Date.now() - t0 };
    }
  }
  const report = await collectSignals(input);
  const key = report.links[0];
  const v = await withModel(input, report.signals, report.links.length > 0, {
    pageText: report.pageText,
    domainAgeDays: report.domainAgeDays,
    mode: "message",
  }, ai);
  // Don't cache a rules-only answer given under a cost limit, or it would be reused for 7 days.
  if (key && ai) await saveVerdict(key.url, key.registered, v);
  // Unsure? Offer up to 3 yes/no questions that could settle it (not stored in the cache).
  if (shouldAsk(v.rating, input)) v.questions = await pickQuestions(input, report.signals, ai);
  return { ...v, checkedAt: new Date().toISOString(), latencyMs: Date.now() - t0 };
}

export interface CallAnswers {
  money?: boolean;
  secret?: boolean;
  authority?: boolean;
  rush?: boolean;
  code?: boolean;
  remote?: boolean;
  family?: boolean;
}

const CALL_SIGNALS: Record<keyof CallAnswers, Signal> = {
  money: { id: "call_money", severity: "strong", text: "They want you to pay or move money." },
  secret: { id: "call_secret", severity: "strong", text: "They ask you to keep the call secret." },
  authority: { id: "call_authority", severity: "medium", text: "They say they are from your bank, the police or a big company. Anyone can pretend this on the phone." },
  rush: { id: "call_rush", severity: "medium", text: "They are rushing you. Real banks and police give you time." },
  code: { id: "call_code", severity: "strong", text: "They ask for a code, PIN or password. No real bank or police officer ever asks for these." },
  remote: { id: "call_remote", severity: "strong", text: "They want you to install an app or give them access to your computer or phone." },
  family: { id: "call_family", severity: "medium", text: "They say they are a family member in trouble. Scammers often pretend to be a grandchild with a new phone number." },
};

export async function analyzeCall(answers: CallAnswers, note = "", hungUp = false, ai = true): Promise<Verdict> {
  const signals: Signal[] = [
    ...(Object.keys(CALL_SIGNALS) as (keyof CallAnswers)[]).filter((k) => answers[k]).map((k) => CALL_SIGNALS[k]),
    ...textSignals(note),
  ];
  const description =
    `What the person told us about the caller (yes answers only): ${
      (Object.keys(CALL_SIGNALS) as (keyof CallAnswers)[]).filter((k) => answers[k]).map((k) => CALL_SIGNALS[k].text).join(" ") || "none"
    }\nNothing else is known about this call. Base reasons only on these answers; do not guess how the call started or ended.` +
    (note.trim() ? `\nWhat the caller said: ${note.trim()}` : "") +
    (hungUp ? "\nThe person has already hung up. Do not tell them to hang up; tell them what to do next. You do not know whether they already shared anything, so do not say they did or did not." : "");
  const v = await withModel(description, signals, false, { mode: "call" }, ai);
  // Applies to rules verdicts too, so someone who already hung up isn't told to hang up.
  if (v.rating !== "low") {
    const first = hungUp
      ? "Well done for hanging up. If you want to check, call your bank or the company yourself, using the number on your card or their official website."
      : "Hang up now. Then call your bank or the company yourself, using the number on your card or their official website.";
    v.steps = [first, ...v.steps.filter((s) => !/hang up|auflegen/i.test(s))].slice(0, 3);
  }
  return { ...v, checkedAt: new Date().toISOString() };
}
