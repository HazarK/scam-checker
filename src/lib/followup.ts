// Follow-up questions: when a check is unsure (amber), ask the person up to 3 simple yes/no questions
// and check again with their answers. Questions come from a fixed list, so the model can only choose,
// never write its own. Safety rules on top: a "yes, they want money or a code" always means red, and
// answers can only lower the rating when no hard warning sign was found.
import { collectSignals, type Signal } from "./signals";
import { buildUserPrompt, callModel, env, isConfigured, type ProviderId } from "./llm";
import { maskPersonalData } from "./mask";
import { maxRating, ratingFloor, defaultSteps, rulesVerdict } from "./rules";
import { HEADLINES, type Rating, type Verdict } from "./types";

export type Answer = "yes" | "no" | "unknown";

export interface FollowUpQuestion {
  id: QuestionId;
  text: string;
}

export const QUESTIONS = {
  know_sender: "Do you know who sent this?",
  expected: "Were you expecting this message?",
  asked_money: "Do they ask you to pay, send money or buy gift cards?",
  asked_code: "Do they ask for a code, PIN, password or your card details?",
  met_person: "Have you met this person face to face?",
  entered_contest: "Did you enter a competition or prize draw?",
  already_acted: "Have you already clicked a link, paid or shared any details?",
} as const;
export type QuestionId = keyof typeof QUESTIONS;
export const QUESTION_IDS = Object.keys(QUESTIONS) as QuestionId[];

// What each answer tells the checker. Missing entries ("I don't know", or an answer that says nothing) add no fact.
const ANSWER_FACTS: Partial<Record<QuestionId, Partial<Record<Answer, Signal>>>> = {
  know_sender: {
    yes: { id: "ans_known_sender", severity: "good", text: "You know who sent this." },
    no: { id: "ans_unknown_sender", severity: "medium", text: "You don't know who sent this." },
  },
  expected: {
    yes: { id: "ans_expected", severity: "good", text: "You were expecting this message." },
    no: { id: "ans_unexpected", severity: "medium", text: "You were not expecting this. Scammers often send messages about orders or problems you know nothing about." },
  },
  asked_money: {
    yes: { id: "ans_money", severity: "strong", text: "They want you to pay or send money. This is how scams make money." },
  },
  asked_code: {
    yes: { id: "ans_code", severity: "strong", text: "They want a code, PIN, password or card details. No real company asks for these by message." },
  },
  met_person: {
    yes: { id: "ans_met", severity: "good", text: "You have met this person face to face." },
    no: { id: "ans_never_met", severity: "medium", text: "You have never met this person face to face." },
  },
  entered_contest: {
    yes: { id: "ans_entered", severity: "good", text: "You did enter a competition." },
    no: { id: "ans_never_entered", severity: "strong", text: "You never entered a prize draw, so you cannot have won one." },
  },
};

// Picking up to 3 questions from a fixed list is a simple task, so it uses the cheaper small model by default
// (Qwen: about half MiniMax's price per token). Set FOLLOWUP_PICKER_PROVIDER=nebius-large to go back.
// Checking again with the person's answers decides the rating, so it stays on the main model.
const PICKER: ProviderId = (env("FOLLOWUP_PICKER_PROVIDER") as ProviderId) || "nebius-small";
const REFINER: ProviderId = (env("PRIMARY_PROVIDER") as ProviderId) || "nebius-large";

const PICK_PROMPT = `You help a scam checker for older adults. A check came out unsure.
Choose up to 3 questions from the list whose answers would most change whether this is a scam or not.
Only choose a question the message does not already answer. Most useful first.
Questions:
${QUESTION_IDS.map((id) => `- ${id}: ${QUESTIONS[id]}`).join("\n")}
Return only JSON: {"questions":["id", ...]}`;

// Simple fallback when the model is slow or unavailable.
export function heuristicQuestions(input: string, signals: Signal[]): QuestionId[] {
  const ids = new Set(signals.map((s) => s.id));
  const t = input.toLowerCase();
  const out: QuestionId[] = [];
  if (/\b(won|winner|prize|gewonnen|gewinn|verlosung|selected|ausgewählt)\b/.test(t)) out.push("entered_contest");
  if (/\b(darling|my love|dear friend|liebling|schatz)\b/.test(t)) out.push("met_person");
  if (/\b(order|parcel|package|delivery|appointment|invoice|bestellung|paket|sendung|termin|rechnung)\b/.test(t)) out.push("expected");
  out.push("know_sender");
  if (!["small_fee", "gift_crypto", "safe_account", "unusual_payment", "easy_money"].some((i) => ids.has(i))) out.push("asked_money");
  if (!ids.has("codes") && !ids.has("card_form")) out.push("asked_code");
  return [...new Set(out)].slice(0, 3);
}

// A green result can still hide a money request from someone pretending to be a friend.
// Only the person knows who sent it, so ask in that case too.
const ASKS_TO_PAY = /(\b(could|can|please|pls|would)\b.{0,40}\b(pay|send|transfer|lend)\b|\bdeposit\b|\bbank details\b|\bsort code\b|\biban\b|\b[üu]berweis|\bk[öo]nntest du .{0,40}(zahlen|schicken|leihen))/i;

export function shouldAsk(rating: Rating, input: string): boolean {
  return rating === "medium" || (rating === "low" && ASKS_TO_PAY.test(input));
}

export async function pickQuestions(input: string, signals: Signal[], ai = true): Promise<FollowUpQuestion[]> {
  let ids: QuestionId[] = [];
  if (ai && isConfigured(PICKER)) {
    try {
      const r = await callModel(PICKER, buildUserPrompt(maskPersonalData(input), signals), 6000, PICK_PROMPT);
      ids = (r.raw?.questions as unknown[] | undefined ?? []).filter((x): x is QuestionId => QUESTION_IDS.includes(x as QuestionId));
    } catch (e) {
      console.error("pickQuestions", (e as Error).message);
    }
  }
  if (!ids.length) ids = heuristicQuestions(input, signals);
  return [...new Set(ids)].slice(0, 3).map((id) => ({ id, text: QUESTIONS[id] }));
}

export function answerSignals(answers: Partial<Record<QuestionId, Answer>>): Signal[] {
  // Paying someone you know and have met (a club, a tradesman you booked) is normal, so it is only a
  // hard warning when the sender is unknown or never met. The model still weighs it.
  const trusted = answers.know_sender === "yes" && answers.met_person !== "no";
  return QUESTION_IDS.flatMap((id) => {
    const a = answers[id];
    let s = a && ANSWER_FACTS[id]?.[a];
    if (s && id === "asked_money" && trusted) s = { ...s, severity: "medium", text: "They ask you to pay. Check first, in person or on a number you already have." };
    return s ? [s] : [];
  });
}

export function cleanAnswers(x: unknown): Partial<Record<QuestionId, Answer>> {
  const out: Partial<Record<QuestionId, Answer>> = {};
  if (x && typeof x === "object") {
    for (const id of QUESTION_IDS) {
      const a = (x as Record<string, unknown>)[id];
      if (a === "yes" || a === "no" || a === "unknown") out[id] = a;
    }
  }
  return out;
}

const RANK: Record<Rating, number> = { low: 0, medium: 1, high: 2 };

// The lowest rating allowed after answers.
export function refinedFloor(messageSignals: Signal[], fromAnswers: Signal[]): Rating {
  let floor = ratingFloor(messageSignals);
  // Any hard warning sign in the message itself: answers can't make it green.
  if (messageSignals.some((s) => s.severity === "strong")) floor = maxRating(floor, "medium");
  // "Yes, they want money / a code" or "I never entered a prize draw": red.
  if (fromAnswers.some((s) => s.severity === "strong")) floor = "high";
  return floor;
}

export async function refineWithAnswers(
  input: string,
  answers: Partial<Record<QuestionId, Answer>>,
  opts: { network?: boolean; provider?: ProviderId; ai?: boolean } = {},
): Promise<Verdict & { before?: Rating }> {
  const t0 = Date.now();
  const report = await collectSignals(input, { network: opts.network });
  const fromAnswers = answerSignals(answers);
  const signals = [...report.signals, ...fromAnswers];
  const hasLink = report.links.length > 0;
  const floor = refinedFloor(report.signals, fromAnswers);
  const acted = answers.already_acted === "yes";
  const told = QUESTION_IDS.filter((id) => answers[id] && answers[id] !== "unknown" && id !== "already_acted")
    .map((id) => `- ${QUESTIONS[id]} ${answers[id] === "yes" ? "Yes" : "No"}`)
    .join("\n");

  let v: Verdict;
  const provider = opts.provider || REFINER;
  const fallback = rulesVerdict(signals, hasLink);
  if (opts.ai === false || !isConfigured(provider)) v = fallback;
  else {
    try {
      const prompt =
        buildUserPrompt(maskPersonalData(input), signals, { pageText: report.pageText, domainAgeDays: report.domainAgeDays, mode: "message" }) +
        `\n\nWHAT THE PERSON TOLD US (their own answers, trust them):\n${told || "- nothing"}` +
        `\nUse these answers. If they know the sender and expected this, and nothing asks for money, codes or details, it is "low".` +
        `\nIf they don't know the sender and did not expect it, and it pushes them to act, pay or click, it is "high".` +
        `\nA stranger they have never met starting a friendly chat out of nowhere (a "wrong number", compliments, "can we be friends") is how romance and investment scams begin: "high".` +
        `\nMention the most important answer in your reasons.` +
        (acted ? `\nThe person has ALREADY clicked, paid or shared details. If the rating is not low, the first step must be to call their bank on the number on their card.` : "");
      const r = await callModel(provider, prompt, 12000);
      const rating = maxRating(r.rating, floor);
      const raised = rating !== r.rating;
      v = {
        rating,
        headline: HEADLINES[rating],
        reasons: (raised ? rulesVerdict(signals, hasLink).reasons : r.reasons.length ? r.reasons : fallback.reasons).slice(0, 3),
        steps: (raised || !r.steps.length ? defaultSteps(rating, hasLink) : r.steps).slice(0, 3),
        scamType: r.scamType,
        source: "model",
        model: r.model,
      };
    } catch (e) {
      console.error("refine failed", (e as Error).message);
      v = fallback;
    }
  }
  v.rating = maxRating(v.rating, floor);
  v.headline = HEADLINES[v.rating];
  if (acted && v.rating !== "low" && !/bank/i.test(v.steps[0] || "")) {
    v.steps = ["Call your bank now on the number on the back of your card and tell them what happened.", ...v.steps].slice(0, 3);
  }
  return { ...v, latencyMs: Date.now() - t0, checkedAt: new Date().toISOString() };
}

export const ratingRank = (r: Rating) => RANK[r];
