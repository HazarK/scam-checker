"use client";

import Link from "next/link";
import { LESSONS, UI, scamOfTheWeek, t } from "@/lib/lessons";
import { Shell, useLang } from "./shell";

export default function Learn() {
  const [lang, setLang] = useLang();
  const week = scamOfTheWeek();
  return (
    <Shell lang={lang} setLang={setLang}>
      <section className="stack">
        <h1>{t(UI.learnTitle, lang)}</h1>
        <p className="lead">{t(UI.learnLead, lang)}</p>

        <Link href={`/learn/${week.id}`} className="card week">
          <p className="step">⭐ {t(UI.ofWeek, lang)}</p>
          <div className="lesson-row">
            <span className="lesson-emoji" aria-hidden>{week.emoji}</span>
            <div>
              <h2 style={{ margin: 0 }}>{t(week.title, lang)}</h2>
              <p className="fine" style={{ marginTop: 6 }}>{t(week.rule, lang)}</p>
            </div>
          </div>
        </Link>

        <Link href="/learn/quiz" className="big primary as-btn">{t(UI.quizBtn, lang)}</Link>
        <p className="fine" style={{ marginTop: -8 }}>{t(UI.quizLead, lang)}</p>

        <h2>{t(UI.allLessons, lang)}</h2>
        <div className="lesson-grid">
          {LESSONS.map((l) => (
            <Link key={l.id} href={`/learn/${l.id}`} className="card lesson-card">
              <span className="lesson-emoji" aria-hidden>{l.emoji}</span>
              <span className="lesson-title">{t(l.title, lang)}</span>
            </Link>
          ))}
        </div>

        <Link className="big secondary as-btn" href="/">{t(UI.check, lang)}</Link>
        <p className="fine">{t(UI.demo, lang)}</p>
      </section>
    </Shell>
  );
}
