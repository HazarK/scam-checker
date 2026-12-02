// Model calls. Nebius Token Factory and OpenAI both speak the OpenAI-compatible API.
import type { Signal } from "./signals";
import type { Rating } from "./types";

// Trim stray whitespace/commas that sneak in when keys are pasted into settings.
export const env = (k: string) => process.env[k]?.trim().replace(/[\s,]+$/, "") || undefined;

export type ProviderId = "nebius-large" | "nebius-small" | "openai" | "openai-legacy";

interface ProviderCfg {
  label: string;
  baseURL?: string;
  apiKey?: string;
  model: string;
  // USD per 1M tokens (input, output). Override via env; check the providers' pricing pages.
  priceIn: number;
  priceOut: number;
}

export function providers(): Record<ProviderId, ProviderCfg> {
  const nebiusBase = env("NEBIUS_BASE_URL") || "https://api.tokenfactory.nebius.com/v1/";
  return {
    "nebius-large": {
      label: "Open model, large (Nebius Token Factory)",
      baseURL: nebiusBase,
      apiKey: env("NEBIUS_API_KEY"),
      model: env("NEBIUS_MODEL_LARGE") || "MiniMaxAI/MiniMax-M3.1-Flash",
      priceIn: Number(env("NEBIUS_LARGE_PRICE_IN") || 0.15),
      priceOut: Number(env("NEBIUS_LARGE_PRICE_OUT") || 0.6),
    },
    "nebius-small": {
      label: "Open model, small (Nebius Token Factory)",
      baseURL: nebiusBase,
      apiKey: env("NEBIUS_API_KEY"),
      model: env("NEBIUS_MODEL_SMALL") || "Qwen/Qwen3-30B-A3B-Instruct-2507",
      priceIn: Number(env("NEBIUS_SMALL_PRICE_IN") || 0.1),
      priceOut: Number(env("NEBIUS_SMALL_PRICE_OUT") || 0.3),
    },
    openai: {
      label: "Closed model (OpenAI, current)",
      apiKey: env("OPENAI_API_KEY"),
      model: env("OPENAI_MODEL") || "gpt-5.4-mini",
      priceIn: Number(env("OPENAI_PRICE_IN") || 0.75),
      priceOut: Number(env("OPENAI_PRICE_OUT") || 4.5),
    },
    "openai-legacy": {
      label: "Closed model (OpenAI, deprecated)",
      apiKey: env("OPENAI_API_KEY"),
      model: env("OPENAI_LEGACY_MODEL") || "gpt-4o-mini",
      priceIn: Number(env("OPENAI_LEGACY_PRICE_IN") || 0.15),
      priceOut: Number(env("OPENAI_LEGACY_PRICE_OUT") || 0.6),
    },
  };
}

export const SYSTEM_PROMPT = `You are a calm, kind scam-safety helper for older adults who are not technical.
You get a message, link or phone-call description that someone received, plus FACTS from automatic checks.
Decide how likely it is to be a scam and explain it so a 75-year-old understands immediately.

Rules:
- rating: "high" (very likely a scam), "medium" (suspicious, be careful) or "low" (no warning signs found).
- Trust the FACTS. A brand-new website pretending to be a known company is "high".
- Normal everyday messages from friends, family or real companies with no request for money, codes, or details are "low".
- A message to "Mum", "Mama" or "Dad" is NOT suspicious by itself. The "Hi Mum" scam needs a claim of a new or broken phone AND a request for money or help paying. Family chat about visits, food or plans is "low".
- Code or PIN notices that only give you a code and warn you not to share it are "low". Codes are only a warning sign when someone asks you to reply with, read out or hand over a code.
- Bank or company notices that send you to the number on your card or their own app, with no link, no other phone number and no request for details, are "low".
- Talk of a raffle or prize is fine when it is a local event the person took part in and nothing must be paid or entered. "You won" from a stranger, with a fee or details to give, is "high".
- Small money requests between people who clearly know each other (a club, neighbours, a shared gift), with no pressure, secrecy, new number or odd payment method, are "low".
- Strong scam signs, even without a link: moving money to a "safe account", handing cash or gold to a courier, keeping it secret from family or the bank, gift cards or crypto, paying a fee to receive a prize or refund, guaranteed profits, paid "tasks" that need a deposit, and remote access to a computer.
- Only use facts given to you. Never invent details (for example who called, or when).
- Never say something is "safe" or "100%". Say "no warning signs found" instead.
- reasons: at most 3, each one short sentence (max 20 words), everyday words, no jargon (no "phishing", "domain", "TLD", "URL").
- steps: 2-3 concrete actions starting with a verb. Point only to contacts the person already has (number on the back of their card, the company's own app). Never repeat a phone number or link from the message.
- If money may already be lost, the first step is to call their bank on the number on their card.
- Write reasons and steps in the same language as the message (German message -> German answer).
- If CONTENT is only a link with no message text, write in English.
- If the page text looks like an error or "access denied" page, ignore it. A page that does not load is not a sign of a scam; do not mention it.
- Never help make a message look more trustworthy, and never write scam messages.
Return only JSON: {"rating":"high|medium|low","scam_type":"short label or none","reasons":["..."],"steps":["..."]}`;

export function buildUserPrompt(input: string, signals: Signal[], extra?: { pageText?: string; domainAgeDays?: number; mode?: "message" | "call" }) {
  const facts = signals.length ? signals.map((s) => `- [${s.severity}] ${s.text}`).join("\n") : "- No automatic warning signs.";
  return [
    `TYPE: ${extra?.mode === "call" ? "phone call happening now" : "message or link"}`,
    `CONTENT:\n"""${input.slice(0, 3000)}"""`,
    `FACTS:\n${facts}`,
    extra?.domainAgeDays !== undefined ? `DOMAIN AGE (days): ${extra.domainAgeDays}` : "",
    extra?.pageText ? `PAGE TEXT (first part):\n"""${extra.pageText.slice(0, 1200)}"""` : "",
  ]
    .filter(Boolean)
    .join("\n\n");
}

export interface ModelResult {
  rating: Rating;
  scamType?: string;
  reasons: string[];
  steps: string[];
  model: string;
  latencyMs: number;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  raw?: Record<string, any>;
}

export function isConfigured(id: ProviderId) {
  return Boolean(providers()[id].apiKey);
}

export async function callModel(id: ProviderId, userPrompt: string, timeoutMs = 12000, systemPrompt = SYSTEM_PROMPT): Promise<ModelResult> {
  const cfg = providers()[id];
  if (!cfg.apiKey) throw new Error(`${id} not configured`);
  const t0 = Date.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let res: any;
  try {
    const r = await fetch(`${(cfg.baseURL || "https://api.openai.com/v1/").replace(/\/+$/, "")}/chat/completions`, {
      method: "POST",
      signal: ctrl.signal,
      headers: { Authorization: `Bearer ${cfg.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: cfg.model,
        // gpt-5 family rejects max_tokens and a custom temperature.
        ...(/^gpt-5/.test(cfg.model) ? { max_completion_tokens: 4000 } : { temperature: 0, max_tokens: 800 }),
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
    });
    if (!r.ok) throw new Error(`${id} HTTP ${r.status}`);
    res = await r.json();
  } finally {
    clearTimeout(timer);
  }
  const latencyMs = Date.now() - t0;
  const raw = res.choices[0]?.message?.content || "{}";
  const parsed = parseJson(raw);
  const rating: Rating = ["high", "medium", "low"].includes(parsed.rating) ? parsed.rating : "medium";
  const inputTokens = res.usage?.prompt_tokens ?? 0;
  const outputTokens = res.usage?.completion_tokens ?? 0;
  return {
    rating,
    scamType: typeof parsed.scam_type === "string" ? parsed.scam_type : undefined,
    reasons: asStrings(parsed.reasons).slice(0, 3),
    steps: asStrings(parsed.steps).slice(0, 3),
    model: cfg.model,
    latencyMs,
    inputTokens,
    outputTokens,
    costUsd: (inputTokens * cfg.priceIn + outputTokens * cfg.priceOut) / 1_000_000,
    raw: parsed,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function parseJson(raw: string): Record<string, any> {
  try {
    return JSON.parse(raw);
  } catch {
    const m = raw.match(/\{[\s\S]*\}/);
    if (m) {
      try {
        return JSON.parse(m[0]);
      } catch {
        /* fallthrough */
      }
    }
    return {};
  }
}

function asStrings(x: unknown): string[] {
  return Array.isArray(x) ? x.filter((s) => typeof s === "string" && s.trim()).map((s: string) => s.trim()) : [];
}
