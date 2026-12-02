import Link from "next/link";
import { matchLesson } from "@/lib/lessons";
import type { Verdict } from "@/lib/types";

// Small entry points into the Learn area, used on the main check screens.

export function LearnHomeLink() {
  return (
    <Link href="/learn" className="big secondary" style={{ display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none" }}>
      📚 Learn to spot scams
    </Link>
  );
}

export function LessonForVerdict({ verdict }: { verdict: Verdict }) {
  const lesson = matchLesson(verdict);
  if (!lesson) return null;
  return (
    <Link href={`/learn/${lesson.id}`} className="card" style={{ display: "flex", gap: 14, alignItems: "center", color: "var(--fg)", textDecoration: "none" }}>
      <span style={{ fontSize: 36, lineHeight: 1 }} aria-hidden>{lesson.emoji}</span>
      <span>
        <span className="step" style={{ display: "block" }}>Learn about this scam</span>
        <strong style={{ color: "var(--primary)" }}>{lesson.title.en} →</strong>
      </span>
    </Link>
  );
}
