export type Rating = "high" | "medium" | "low";

export interface Verdict {
  rating: Rating;
  headline: string; // one big sentence
  reasons: string[]; // max 3, plain language
  steps: string[]; // max 3, what to do now
  scamType?: string;
  source: "rules" | "model" | "cache";
  model?: string;
  latencyMs?: number;
  checkedAt?: string;
  readText?: string; // screenshot checks: the text we read from the picture
  questions?: { id: string; text: string }[]; // unsure results: up to 3 yes/no follow-up questions
  before?: Rating; // after follow-up answers: the rating before them
  limited?: "person" | "daily"; // a cost limit was hit, so this is a rules-only verdict
}

export const HEADLINES: Record<Rating, string> = {
  high: "This is very likely a scam.",
  medium: "Be careful. Some things look suspicious.",
  low: "We found no warning signs.",
};
