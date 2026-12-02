"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Lang } from "@/lib/lessons";

// Language is remembered per browser. Falls back to the browser language, then English.
export function useLang(): [Lang, (l: Lang) => void] {
  const [lang, setLang] = useState<Lang>("en");
  useEffect(() => {
    try {
      const saved = localStorage.getItem("cf-lang");
      if (saved === "en" || saved === "de") return setLang(saved);
    } catch {
      /* storage blocked */
    }
    if (navigator.language?.toLowerCase().startsWith("de")) setLang("de");
  }, []);
  function choose(l: Lang) {
    setLang(l);
    try {
      localStorage.setItem("cf-lang", l);
    } catch {
      /* storage blocked */
    }
  }
  return [lang, choose];
}

export function say(text: string, lang: Lang) {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang === "de" ? "de-DE" : "en-GB";
  u.rate = 0.9;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
}

export function Shell({ lang, setLang, children }: { lang: Lang; setLang: (l: Lang) => void; children: React.ReactNode }) {
  useEffect(() => () => window.speechSynthesis?.cancel(), []);
  return (
    <main className="wrap">
      <header className="top learn-top">
        <Link className="brand" href="/" aria-label="Back to start">
          <span className="logo">🛡️</span> CheckFirst
        </Link>
        <div className="lang" role="group" aria-label="Language">
          <button aria-pressed={lang === "en"} onClick={() => setLang("en")}>English</button>
          <button aria-pressed={lang === "de"} onClick={() => setLang("de")}>Deutsch</button>
        </div>
      </header>
      {children}
    </main>
  );
}
