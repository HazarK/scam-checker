"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { LESSONS, UI, getLesson, t } from "@/lib/lessons";
import { Shell, say, useLang } from "../shell";

export default function LessonPage() {
  const { id } = useParams<{ id: string }>();
  const [lang, setLang] = useLang();
  const l = getLesson(id);

  if (!l) {
    return (
      <Shell lang={lang} setLang={setLang}>
        <section className="stack">
          <h1>{lang === "de" ? "Lektion nicht gefunden" : "Lesson not found"}</h1>
          <Link className="big primary as-btn" href="/learn">{t(UI.back, lang)}</Link>
        </section>
      </Shell>
    );
  }

  const idx = LESSONS.indexOf(l);
  const next = LESSONS[(idx + 1) % LESSONS.length];

  function readAloud() {
    say(
      [
        t(l!.title, lang),
        t(l!.story, lang),
        t(UI.signs, lang),
        ...l!.signs[lang],
        t(UI.todo, lang),
        ...l!.todo[lang],
        t(UI.remember, lang),
        t(l!.rule, lang),
      ].join(". "),
      lang,
    );
  }

  return (
    <Shell lang={lang} setLang={setLang}>
      <section className="stack">
        <Link className="link" href="/learn">{t(UI.back, lang)}</Link>
        <h1><span aria-hidden>{l.emoji}</span> {t(l.title, lang)}</h1>
        <p className="lead" style={{ color: "var(--fg)" }}>{t(l.story, lang)}</p>

        <button className="big secondary" onClick={readAloud}>{t(UI.read, lang)}</button>

        <figure className="example">
          <img src={l.image} alt={t(l.imageAlt, lang)} loading="lazy" />
          <figcaption className="fine">{t(UI.example, lang)}</figcaption>
        </figure>

        <div className="card" style={{ background: "var(--red-bg)", borderColor: "var(--red)" }}>
          <h2 style={{ marginTop: 0, color: "var(--red)" }}>🚩 {t(UI.signs, lang)}</h2>
          <ul>{l.signs[lang].map((s) => <li key={s}>{s}</li>)}</ul>
        </div>

        <div className="card todo">
          <h2>✅ {t(UI.todo, lang)}</h2>
          <ol>{l.todo[lang].map((s) => <li key={s}>{s}</li>)}</ol>
        </div>

        <div className="card rule">
          <p className="step">{t(UI.remember, lang)}</p>
          <p className="say-line">“{t(l.rule, lang)}”</p>
        </div>

        <Link className="big primary as-btn" href={`/learn/${next.id}`}>
          {next.emoji} {t(next.title, lang)} →
        </Link>
        <Link className="big secondary as-btn" href="/learn/quiz">{t(UI.quizBtn, lang)}</Link>
        <p className="fine">{t(UI.demo, lang)}</p>
      </section>
    </Shell>
  );
}
