"use client";

import { useRef, useState } from "react";
import type { Verdict } from "@/lib/types";
import { LIMIT_NOTES } from "@/lib/limit-notes";
import { LearnHomeLink, LessonForVerdict } from "./learn/links";

type Screen = "home" | "check" | "call" | "hangup" | "loading" | "result";

// Most dangerous first: one "yes" to a strong question means hang up right away.
const CALL_QUESTIONS: { key: string; q: string; strong?: boolean }[] = [
  { key: "money", q: "Are they asking you to pay, transfer or move money?", strong: true },
  { key: "code", q: "Are they asking for a code, PIN or password?", strong: true },
  { key: "remote", q: "Do they want you to install an app or open your computer for them?", strong: true },
  { key: "authority", q: "Do they say they are from your bank, the police or a big company?" },
  { key: "family", q: "Do they say they are a family member who needs help?" },
  { key: "rush", q: "Are they rushing you or saying something bad will happen?" },
  { key: "secret", q: "Are they asking you to keep this secret?" },
];

const HANGUP_LINE = "I will call you back on the number I already have. Goodbye.";

const HANGUP_REASON: Record<string, string> = {
  money: "Real banks, police and companies never ask you to move money on a phone call.",
  code: "No real bank or police officer ever asks for a code, PIN or password.",
  remote: "Real companies never call you to install an app or get into your computer.",
};

const isGerman = (text: string) => /[äöüß]|\b(nicht|sie|und|der|die|das)\b/i.test(text);

const LABEL = { high: "very likely a scam", medium: "be careful", low: "no warning signs" } as const;

const COLORS = {
  high: { bg: "var(--red-bg)", fg: "var(--red)", icon: "⛔" },
  medium: { bg: "var(--amber-bg)", fg: "var(--amber)", icon: "⚠️" },
  low: { bg: "var(--green-bg)", fg: "var(--green)", icon: "✓" },
} as const;

export default function Home() {
  const [screen, setScreen] = useState<Screen>("home");
  const [input, setInput] = useState("");
  const [answers, setAnswers] = useState<Record<string, boolean>>({});
  const [qIndex, setQIndex] = useState(0);
  const [note, setNote] = useState("");
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(false);
  // Follow-up questions for unsure (amber) results.
  const [checked, setChecked] = useState("");
  const [fIndex, setFIndex] = useState(0);
  const [fAnswers, setFAnswers] = useState<Record<string, string>>({});
  const [fState, setFState] = useState<"ask" | "checking" | "done" | "skipped">("ask");

  function reset() {
    window.speechSynthesis?.cancel();
    setScreen("home");
    setInput("");
    setAnswers({});
    setQIndex(0);
    setNote("");
    setVerdict(null);
    setError("");
    resetFollowUp();
  }

  function resetFollowUp() {
    setFIndex(0);
    setFAnswers({});
    setFState("ask");
  }

  async function followUp(a: "yes" | "no" | "unknown") {
    if (!verdict?.questions) return;
    const q = verdict.questions[fIndex];
    const next = { ...fAnswers, [q.id]: a };
    setFAnswers(next);
    if (fIndex + 1 < verdict.questions.length) {
      setFIndex(fIndex + 1);
      return;
    }
    if (Object.values(next).every((x) => x === "unknown")) {
      setFState("skipped");
      return;
    }
    setFState("checking");
    try {
      const r = await fetch("/api/refine", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ input: checked, answers: next, before: verdict.rating }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setVerdict({ ...j, readText: verdict.readText });
      setFState("done");
    } catch {
      setFState("skipped");
    }
  }

  async function post(url: string, body: { input?: string } & Record<string, unknown>) {
    setReading(url.includes("image"));
    setScreen("loading");
    setError("");
    try {
      const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Something went wrong.");
      setVerdict(j);
      setChecked(j.readText || body.input || "");
      resetFollowUp();
      setScreen("result");
    } catch (e) {
      setError((e as Error).message || "Something went wrong. Please try again.");
      setScreen(url.includes("call") ? "call" : "check");
    }
  }

  // Shrink the picture in the browser so uploads stay small and fast. Nothing is stored.
  async function shrink(file: Blob): Promise<string> {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((ok, bad) => {
        const i = new Image();
        i.onload = () => ok(i);
        i.onerror = () => bad(new Error("bad image"));
        i.src = url;
      });
      const scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.round(img.naturalWidth * scale);
      c.height = Math.round(img.naturalHeight * scale);
      const ctx = c.getContext("2d")!;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      return c.toDataURL("image/jpeg", 0.85);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function checkPicture(file: Blob | null | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please choose a picture, for example a screenshot.");
      return;
    }
    let image: string;
    try {
      image = await shrink(file);
    } catch {
      setError("Sorry, we could not open this picture. Please try another one.");
      return;
    }
    await post("/api/check-image", { image });
  }

  function onPaste(e: React.ClipboardEvent) {
    const item = Array.from(e.clipboardData.items).find((i) => i.type.startsWith("image/"));
    if (item) {
      e.preventDefault();
      checkPicture(item.getAsFile());
    }
  }

  function answer(yes: boolean) {
    const q = CALL_QUESTIONS[qIndex];
    const next = { ...answers, [q.key]: yes };
    setAnswers(next);
    if (yes && q.strong) {
      // No time to lose during a call: show "hang up" at once, details come after.
      setScreen("hangup");
      say(`Hang up now. ${HANGUP_REASON[q.key]}`);
      return;
    }
    setQIndex(qIndex + 1);
  }

  function say(text: string) {
    if (!window.speechSynthesis) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = /[äöüß]|\b(nicht|sie|und|der|die|das)\b/i.test(text) ? "de-DE" : "en-GB";
    u.rate = 0.9;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  }

  function speak() {
    if (!verdict || !window.speechSynthesis) return;
    say([verdict.headline, ...verdict.reasons, "What to do now.", ...verdict.steps].join(". "));
  }

  async function share() {
    if (!verdict) return;
    const text = `I checked something with CheckFirst: ${verdict.headline}\n\nWhy:\n- ${verdict.reasons.join("\n- ")}\n\nCan you help me?`;
    if (navigator.share) {
      try {
        await navigator.share({ text });
        return;
      } catch {
        /* user cancelled, fall through */
      }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
  }

  return (
    <main className="wrap">
      <header className="top">
        <button className="brand" onClick={reset} aria-label="Back to start">
          <span className="logo">🛡️</span> CheckFirst
        </button>
      </header>

      {screen === "home" && (
        <section className="stack">
          <h1>Not sure if something is a scam?</h1>
          <p className="lead">Check it here first. It's free and takes a few seconds.</p>
          <button className="big primary" onClick={() => setScreen("check")}>
            📩 Check a message, link or screenshot
          </button>
          <button className="big secondary" onClick={() => setScreen("call")}>
            📞 I'm on a phone call right now
          </button>
          <LearnHomeLink />
          <p className="fine">
            CheckFirst is a prototype and can be wrong. If in doubt, call your bank or someone you trust.
            <br />We never keep the messages you paste.
          </p>
        </section>
      )}

      {screen === "check" && (
        <section className="stack">
          <h1>Paste the message or link</h1>
          <p className="lead">Copy the text message, email, WhatsApp message or web address, and paste it in the box.</p>
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onPaste={onPaste}
            placeholder="For example: Your parcel is waiting. Pay €1.99 at ..."
            rows={6}
            autoFocus
          />
          {error && <p className="error">{error}</p>}
          <button className="big primary" disabled={!input.trim()} onClick={() => post("/api/check", { input })}>
            Check it
          </button>
          <p className="or">or</p>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              checkPicture(f);
            }}
          />
          <button className="big secondary" onClick={() => fileRef.current?.click()}>
            📷 Check a screenshot or photo
          </button>
          <p className="fine">We read the picture, then forget it. We never keep it.</p>
          <button className="link" onClick={reset}>← Back</button>
        </section>
      )}

      {screen === "call" && qIndex < CALL_QUESTIONS.length && (
        <section className="stack">
          <p className="step">Question {qIndex + 1} of {CALL_QUESTIONS.length}</p>
          <h1>{CALL_QUESTIONS[qIndex].q}</h1>
          <div className="row">
            <button className="big yes" onClick={() => answer(true)}>Yes</button>
            <button className="big no" onClick={() => answer(false)}>No</button>
          </div>
          <button className="link" onClick={() => (qIndex ? setQIndex(qIndex - 1) : reset())}>← Back</button>
        </section>
      )}

      {screen === "hangup" && (
        <section className="stack">
          <div className="card alarm" role="alert">
            <div className="verdict"><span className="icon">☎️</span>Hang up now.</div>
            <p className="alarm-why">{HANGUP_REASON[CALL_QUESTIONS[qIndex].key]}</p>
            <p className="alarm-why">It is OK to hang up without saying anything. You are not being rude.</p>
          </div>
          <div className="card">
            <h2 style={{ marginTop: 0 }}>If you want to say something</h2>
            <p className="say-line">“{HANGUP_LINE}”</p>
          </div>
          <button
            className="big primary"
            onClick={() => post("/api/call", { answers: { ...answers }, note, hungUp: true })}
          >
            I hung up. What now?
          </button>
          <button className="big secondary" onClick={() => say(`Hang up now. ${HANGUP_REASON[CALL_QUESTIONS[qIndex].key]}`)}>
            🔊 Read it to me
          </button>
        </section>
      )}

      {screen === "call" && qIndex >= CALL_QUESTIONS.length && (
        <section className="stack">
          <h1>Anything else they said?</h1>
          <p className="lead">This is optional. For example: "They said my account will be closed today."</p>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} />
          {error && <p className="error">{error}</p>}
          <button className="big primary" onClick={() => post("/api/call", { answers, note })}>
            Show me what to do
          </button>
          <button className="link" onClick={() => setQIndex(CALL_QUESTIONS.length - 1)}>← Back</button>
        </section>
      )}

      {screen === "loading" && (
        <section className="stack center">
          <div className="spinner" aria-hidden />
          <h1>{reading ? "Reading your picture…" : "Checking…"}</h1>
          <p className="lead">{reading ? "This takes about ten seconds." : "This takes a few seconds."}</p>
        </section>
      )}

      {screen === "result" && verdict && (
        <section className="stack">
          {verdict.before && verdict.before !== verdict.rating && fState === "done" && (
            <p className="changed">Thanks. Your answers changed the result from “{LABEL[verdict.before]}” to “{LABEL[verdict.rating]}”.</p>
          )}
          {verdict.before && verdict.before === verdict.rating && fState === "done" && (
            <p className="changed">Thanks. We checked again with your answers.</p>
          )}
          <div className="card" style={{ background: COLORS[verdict.rating].bg, borderColor: COLORS[verdict.rating].fg }}>
            <div className="verdict" style={{ color: COLORS[verdict.rating].fg }}>
              <span className="icon">{COLORS[verdict.rating].icon}</span>
              {verdict.headline}
            </div>
            {verdict.reasons.length > 0 && (
              <>
                <h2>Why</h2>
                <ul>{verdict.reasons.map((r, i) => <li key={i}>{r}</li>)}</ul>
              </>
            )}
          </div>
          <p className="caveat" role="note">
            {isGerman(verdict.headline + " " + verdict.reasons.join(" "))
              ? verdict.rating === "low"
                ? "Keine Warnzeichen heißt nicht sicher. CheckFirst ist ein Prototyp und kann sich irren. Im Zweifel rufen Sie Ihre Bank oder eine Vertrauensperson an."
                : "CheckFirst ist ein Prototyp und kann sich irren. Im Zweifel rufen Sie Ihre Bank oder eine Vertrauensperson an."
              : verdict.rating === "low"
                ? "No warning signs does not mean safe. CheckFirst is a prototype and can be wrong. If in doubt, call your bank or someone you trust."
                : "CheckFirst is a prototype and can be wrong. If in doubt, call your bank or someone you trust."}
          </p>
          {verdict.limited && (
            <p className="caveat" role="note">
              {LIMIT_NOTES[verdict.limited][isGerman(verdict.headline + " " + verdict.reasons.join(" ")) ? "de" : "en"]}
            </p>
          )}
          {verdict.questions && verdict.questions.length > 0 && fState === "ask" && (
            <div className="card ask" aria-live="polite">
              <p className="step">Help us be sure · Question {fIndex + 1} of {verdict.questions.length}</p>
              <h2 className="ask-q">{verdict.questions[fIndex].text}</h2>
              <div className="row">
                <button className="big answer" onClick={() => followUp("yes")}>Yes</button>
                <button className="big answer" onClick={() => followUp("no")}>No</button>
              </div>
              <div className="ask-more">
                <button className="link" onClick={() => followUp("unknown")}>I don&apos;t know</button>
                <button className="link" onClick={() => setFState("skipped")}>Skip the questions</button>
              </div>
            </div>
          )}
          {fState === "checking" && (
            <div className="card ask center-row">
              <div className="spinner small" aria-hidden />
              <span>Checking again with your answers…</span>
            </div>
          )}
          {verdict.readText && (
            <details className="card read">
              <summary>What we read from your picture</summary>
              <p>{verdict.readText}</p>
            </details>
          )}
          <div className="card todo">
            <h2>What to do now</h2>
            <ol>{verdict.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
          </div>
          <LessonForVerdict verdict={verdict} />
          <div className="row">
            <button className="big secondary" onClick={speak}>🔊 Read it to me</button>
            <button className="big secondary" onClick={share}>👨‍👩‍👧 Send to my family</button>
          </div>
          <button className="big primary" onClick={reset}>Check something else</button>
          <p className="fine">
            This is a warning tool, not a guarantee.
            {verdict.source === "cache" && " (Recently checked result.)"}
          </p>
        </section>
      )}
    </main>
  );
}
