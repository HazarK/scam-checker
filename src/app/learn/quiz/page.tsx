"use client";

import Link from "next/link";
import { useState } from "react";
import { QUIZ, UI, getLesson, t } from "@/lib/lessons";
import { Shell, say, useLang } from "../shell";

export default function Quiz() {
  const [lang, setLang] = useLang();
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<boolean | null>(null); // true = said "scam"
  const [score, setScore] = useState(0);

  const done = i >= QUIZ.length;
  const q = QUIZ[Math.min(i, QUIZ.length - 1)];
  const correct = picked !== null && picked === q.scam;
  const lesson = q.lesson ? getLesson(q.lesson) : undefined;

  function pick(scam: boolean) {
    if (picked !== null) return;
    setPicked(scam);
    if (scam === q.scam) setScore(score + 1);
    say(`${scam === q.scam ? t(UI.right, lang) : t(UI.wrong, lang)} ${t(q.why, lang)}`, lang);
  }

  function next() {
    window.speechSynthesis?.cancel();
    setPicked(null);
    setI(i + 1);
    window.scrollTo({ top: 0 });
  }

  function restart() {
    setI(0);
    setPicked(null);
    setScore(0);
  }

  async function share() {
    const text =
      lang === "de"
        ? `Ich habe ${score} von ${QUIZ.length} Betrugsnachrichten erkannt. Probier es auch: ${location.origin}/learn/quiz`
        : `I spotted ${score} of ${QUIZ.length} scam messages. Try it too: ${location.origin}/learn/quiz`;
    if (navigator.share) {
      try {
        await navigator.share({ text });
        return;
      } catch {
        /* cancelled */
      }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
  }

  if (done) {
    const good = score >= QUIZ.length - 1;
    return (
      <Shell lang={lang} setLang={setLang}>
        <section className="stack center">
          <div className="score" aria-hidden>{good ? "🏆" : "👍"}</div>
          <h1>{t(UI.scoreTitle, lang, { s: score, t: QUIZ.length })}</h1>
          <p className="lead">{t(good ? UI.scoreGood : UI.scoreOk, lang)}</p>
        </section>
        <section className="stack" style={{ marginTop: 24 }}>
          <button className="big secondary" onClick={share}>{t(UI.share, lang)}</button>
          <button className="big secondary" onClick={restart}>{t(UI.again, lang)}</button>
          <Link className="big primary as-btn" href="/learn">{t(UI.allLessons, lang)}</Link>
        </section>
      </Shell>
    );
  }

  return (
    <Shell lang={lang} setLang={setLang}>
      <section className="stack">
        <Link className="link" href="/learn">{t(UI.back, lang)}</Link>
        <p className="step">
          {t(UI.quizTitle, lang)} · {t(UI.qOf, lang, { n: i + 1, t: QUIZ.length })}
        </p>
        <div className="progress" aria-hidden>
          <span style={{ width: `${(i / QUIZ.length) * 100}%` }} />
        </div>
        <h1>{t(UI.isIt, lang)}</h1>
        <p className="lead">{t(q.what, lang)}</p>

        <figure className="example quiz-img">
          <img src={q.image} alt={t(q.what, lang)} />
        </figure>

        {picked === null ? (
          <div className="row">
            <button className="big yes" onClick={() => pick(true)}>{t(UI.scam, lang)}</button>
            <button className="big no" onClick={() => pick(false)}>{t(UI.real, lang)}</button>
          </div>
        ) : (
          <>
            <div
              className="card"
              role="status"
              style={{
                background: correct ? "var(--green-bg)" : "var(--amber-bg)",
                borderColor: correct ? "var(--green)" : "var(--amber)",
              }}
            >
              <div className="verdict" style={{ color: correct ? "var(--green)" : "var(--amber)", fontSize: 28 }}>
                {correct ? "🎉" : "🤔"} {t(correct ? UI.right : UI.wrong, lang)}
              </div>
              <p style={{ fontWeight: 700, margin: "12px 0 6px" }}>
                {t(UI.itWas, lang)} {q.scam ? t(UI.aScam, lang) : t(UI.genuine, lang)}
              </p>
              <p style={{ margin: 0 }}>{t(q.why, lang)}</p>
              {lesson && (
                <p style={{ margin: "12px 0 0" }}>
                  <Link href={`/learn/${lesson.id}`}>{t(UI.learnMore, lang)}</Link>
                </p>
              )}
            </div>
            <button className="big primary" onClick={next} autoFocus>
              {i + 1 < QUIZ.length ? t(UI.next, lang) : t(UI.finish, lang)}
            </button>
          </>
        )}
        <p className="fine">{t(UI.demo, lang)}</p>
      </section>
    </Shell>
  );
}
