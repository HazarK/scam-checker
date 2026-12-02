// Rules-only baseline: no AI. Used as the fallback and as the eval baseline.
import type { Signal } from "./signals";
import { HEADLINES, type Rating, type Verdict } from "./types";

export function rulesScore(signals: Signal[]): number {
  let score = 0;
  for (const s of signals) {
    if (s.severity === "strong") score += 3;
    else if (s.severity === "medium") score += 1.5;
    else if (s.severity === "weak") score += 0.5;
    else if (s.severity === "good") score -= 1.5;
  }
  return score;
}

export function rulesRating(signals: Signal[]): Rating {
  const score = rulesScore(signals);
  if (score >= 3) return "high";
  if (score >= 1.5) return "medium";
  return "low";
}

// The lowest rating the model is allowed to give, based on hard facts.
export function ratingFloor(signals: Signal[]): Rating {
  const ids = new Set(signals.map((s) => s.id));
  // Phone calls: a caller asking for money, codes or remote access is a scam until proven otherwise.
  const call = signals.filter((s) => s.id.startsWith("call_"));
  if (call.some((s) => s.severity === "strong")) return "high";
  if (call.length >= 2) return "medium";
  const strongLink = ["impersonation", "ip_host", "card_form"].some((i) => ids.has(i));
  if (strongLink && (ids.has("new_domain") || ids.has("young_domain") || ids.has("card_form"))) return "high";
  if (strongLink || ids.has("new_domain")) return "medium";
  return "low";
}

export const RANK: Record<Rating, number> = { low: 0, medium: 1, high: 2 };
export const maxRating = (a: Rating, b: Rating): Rating => (RANK[a] >= RANK[b] ? a : b);

export function defaultSteps(rating: Rating, hasLink: boolean, mode: "message" | "call" = "message"): string[] {
  if (mode === "call" && rating !== "low")
    return [
      "Hang up now. Then call your bank or the company yourself, using the number on your card or their official website.",
      "Do not send money, read out codes, or install anything they ask for.",
      "If you already paid or shared details, call your bank right away and tell someone you trust.",
    ];
  if (rating === "high")
    return [
      hasLink ? "Do not click the link and do not enter any details." : "Do not reply and do not send any money or codes.",
      "Delete the message. If you already paid or entered card details, call your bank now on the number on the back of your card.",
      "If in doubt, ask someone you trust before doing anything.",
    ];
  if (rating === "medium")
    return [
      "Don't use the link in the message. Open the company's own app or type their address yourself.",
      "Contact the company using a phone number you already know, not one from the message.",
      "If in doubt, ask someone you trust.",
    ];
  return [
    "Still only enter card details on websites you opened yourself.",
    "If something feels wrong later, stop and ask someone you trust.",
  ];
}

export function rulesVerdict(signals: Signal[], hasLink: boolean, mode: "message" | "call" = "message"): Verdict {
  const rating = maxRating(rulesRating(signals), ratingFloor(signals));
  const bad = signals.filter((s) => s.severity !== "good").sort((a, b) => sevRank(b) - sevRank(a));
  const reasons = (rating === "low" ? signals.filter((s) => s.severity === "good") : bad).slice(0, 3).map((s) => s.text);
  return {
    rating,
    headline: HEADLINES[rating],
    reasons: reasons.length ? reasons : rating === "low" ? ["None of our checks found a known warning sign."] : [],
    steps: defaultSteps(rating, hasLink, mode),
    source: "rules",
  };
}

function sevRank(s: Signal) {
  return s.severity === "strong" ? 3 : s.severity === "medium" ? 2 : 1;
}
