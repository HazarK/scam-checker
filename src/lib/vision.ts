// Read a screenshot with an open vision model on Nebius Token Factory.
// The image is only sent to the model; it is never stored.
import { env } from "./llm";

export interface ImageReading {
  kind: string;
  sender: string;
  text: string;
  visual: string;
  model: string;
  latencyMs: number;
}

const PROMPT = `You read screenshots for a scam checker. The screenshot shows a text message, WhatsApp chat, email, web page or pop-up that someone received.
Copy what is written. Do not judge it, do not summarise it, do not add anything.
Skip labels that only say "demo", "sample" or "fictional", and skip phone status bars (time, battery).
Return only JSON:
{"kind":"sms|whatsapp|email|website|popup|other",
 "sender":"sender name, number or email address as shown, or empty",
 "text":"all message or page text, word for word, keeping every link and web address exactly",
 "visual":"one short sentence about visual details that matter, such as the web address in the address bar, a 'Not secure' warning, a countdown or fake logo; or empty"}
If there is no readable message text, return {"kind":"other","sender":"","text":"","visual":""}.`;

const MAX_DATA_URL = 6_000_000; // ~4.5 MB image

export function validImageDataUrl(x: unknown): x is string {
  return typeof x === "string" && x.length < MAX_DATA_URL && /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(x);
}

async function callVision(model: string, dataUrl: string, timeoutMs: number) {
  const base = (env("NEBIUS_BASE_URL") || "https://api.tokenfactory.nebius.com/v1/").replace(/\/+$/, "");
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(`${base}/chat/completions`, {
      method: "POST",
      signal: ctrl.signal,
      headers: { Authorization: `Bearer ${env("NEBIUS_API_KEY")}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        temperature: 0,
        max_tokens: 1500,
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: PROMPT },
              { type: "image_url", image_url: { url: dataUrl } },
            ],
          },
        ],
      }),
    });
    if (!r.ok) throw new Error(`vision ${model} HTTP ${r.status}`);
    const j = await r.json();
    return String(j.choices?.[0]?.message?.content || "");
  } finally {
    clearTimeout(timer);
  }
}

function parse(raw: string): Record<string, unknown> {
  const m = raw.match(/\{[\s\S]*\}/);
  if (!m) return { text: raw.trim() };
  try {
    return JSON.parse(m[0]);
  } catch {
    return { text: raw.replace(/```(json)?/g, "").trim() };
  }
}

const str = (x: unknown) => (typeof x === "string" ? x.trim() : "");

export async function readImage(dataUrl: string): Promise<ImageReading> {
  if (!env("NEBIUS_API_KEY")) throw new Error("Picture checks are not switched on yet.");
  const models = [env("NEBIUS_MODEL_VISION") || "google/gemma-3-27b-it", env("NEBIUS_MODEL_VISION_FALLBACK") || "nvidia/Nemotron-3.5-Super-VL"];
  const t0 = Date.now();
  let lastErr: unknown;
  for (const [i, model] of models.entries()) {
    try {
      const p = parse(await callVision(model, dataUrl, i === 0 ? 20000 : 15000));
      const text = str(p.text)
        .split("\n")
        .filter((l) => !/demo sample|fictional|not a real message/i.test(l))
        .join("\n")
        .trim();
      return { kind: str(p.kind) || "other", sender: str(p.sender), text, visual: str(p.visual), model, latencyMs: Date.now() - t0 };
    } catch (e) {
      lastErr = e;
      console.error("vision failed", model, (e as Error).message);
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("vision failed");
}

// Turn what the model read into the same kind of text a person would paste.
export function readingToInput(r: ImageReading): string {
  const visual = /demo|sample|fictional/i.test(r.visual) ? "" : r.visual;
  return [r.sender && `From: ${r.sender}`, r.text, visual && `(Screenshot also shows: ${visual})`].filter(Boolean).join("\n");
}
