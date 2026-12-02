// Hard, non-AI checks on links and message text.
// Every signal has a plain-language explanation so it can be shown to the user as-is.

export type Severity = "strong" | "medium" | "weak" | "good";

export interface Signal {
  id: string;
  severity: Severity;
  text: string; // plain language, shown to the user
}

export interface LinkInfo {
  url: string; // normalised, without query string or fragment
  host: string;
  registered: string; // e.g. dhl-redelivery-eu.com
  tld: string;
}

export interface SignalReport {
  links: LinkInfo[];
  signals: Signal[];
  domainAgeDays?: number;
  pageText?: string;
}

// Brand name -> official registered domains.
export const BRANDS: Record<string, string[]> = {
  paypal: ["paypal.com", "paypal.de", "paypal.me"],
  amazon: ["amazon.com", "amazon.de", "amazon.co.uk", "amazon.fr", "amazon.it", "amazon.es", "amzn.to", "amzn.eu"],
  dhl: ["dhl.com", "dhl.de"],
  dpd: ["dpd.com", "dpd.de", "dpd.co.uk"],
  hermes: ["myhermes.de", "hermesworld.com"],
  ups: ["ups.com"],
  fedex: ["fedex.com"],
  deutschepost: ["deutschepost.de"],
  royalmail: ["royalmail.com"],
  evri: ["evri.com"],
  sparkasse: ["sparkasse.de"],
  volksbank: ["volksbank.de", "vr.de"],
  commerzbank: ["commerzbank.de"],
  deutschebank: ["deutsche-bank.de", "db.com"],
  postbank: ["postbank.de"],
  ing: ["ing.de", "ing.com"],
  n26: ["n26.com"],
  apple: ["apple.com", "icloud.com"],
  microsoft: ["microsoft.com", "live.com", "outlook.com", "office.com"],
  netflix: ["netflix.com"],
  google: ["google.com", "google.de", "youtube.com"],
  facebook: ["facebook.com", "fb.com"],
  instagram: ["instagram.com"],
  whatsapp: ["whatsapp.com"],
  telekom: ["telekom.de", "t-online.de"],
  vodafone: ["vodafone.de", "vodafone.com", "vodafone.co.uk"],
  ebay: ["ebay.com", "ebay.de", "ebay.co.uk"],
  zalando: ["zalando.de", "zalando.com"],
  klarna: ["klarna.com"],
  visa: ["visa.com", "visa.de"],
  mastercard: ["mastercard.com", "mastercard.de"],
  hmrc: ["gov.uk"],
  elster: ["elster.de"],
  barclays: ["barclays.co.uk", "barclays.com"],
  hsbc: ["hsbc.com", "hsbc.co.uk"],
  lloyds: ["lloydsbank.com"],
  chase: ["chase.com"],
};

const BRAND_NAMES: Record<string, string> = {
  paypal: "PayPal", dhl: "DHL", dpd: "DPD", ups: "UPS", fedex: "FedEx", deutschepost: "Deutsche Post", royalmail: "Royal Mail",
  deutschebank: "Deutsche Bank", ing: "ING", n26: "N26", ebay: "eBay", hmrc: "HMRC", hsbc: "HSBC", whatsapp: "WhatsApp",
};

const RISKY_TLDS = new Set([
  "top", "xyz", "icu", "buzz", "click", "live", "online", "site", "cc", "tk", "ml", "ga", "cf", "gq",
  "rest", "cyou", "sbs", "monster", "support", "help", "link", "vip", "win", "loan", "work", "fit", "bond", "info",
]);

const SHORTENERS = new Set([
  "bit.ly", "tinyurl.com", "t.co", "goo.gl", "is.gd", "cutt.ly", "rebrand.ly", "ow.ly", "shorturl.at",
  "t.ly", "s.id", "rb.gy", "tiny.cc", "buff.ly",
]);

const TWO_PART_SUFFIXES = new Set(["co.uk", "org.uk", "gov.uk", "ac.uk", "com.au", "co.nz", "co.jp", "com.br", "com.tr", "co.za"]);

export function registeredDomain(host: string): string {
  const parts = host.toLowerCase().replace(/^www\./, "").split(".");
  if (parts.length <= 2) return parts.join(".");
  const lastTwo = parts.slice(-2).join(".");
  if (TWO_PART_SUFFIXES.has(lastTwo)) return parts.slice(-3).join(".");
  return lastTwo;
}

const URL_RE = /\b((?:https?:\/\/)?(?:(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}|\d{1,3}(?:\.\d{1,3}){3})(?::\d+)?(?:\/[^\s<>"')\]]*)?)/gi;

export function extractLinks(text: string): LinkInfo[] {
  const seen = new Set<string>();
  const out: LinkInfo[] = [];
  for (const m of text.matchAll(URL_RE)) {
    let raw = m[1].replace(/[.,;:!?]+$/, "");
    // skip email addresses (the match is preceded by @)
    if (m.index && text[m.index - 1] === "@") continue;
    if (!/^https?:\/\//i.test(raw)) raw = "https://" + raw;
    try {
      const u = new URL(raw);
      const host = u.hostname.toLowerCase();
      const tld = host.split(".").pop() || "";
      const isIp = /^\d+\.\d+\.\d+\.\d+$/.test(host);
      if (!isIp && !/^[a-z]{2,24}$/.test(tld)) continue;
      // Drop query string and fragment: they can contain personal tokens.
      const url = `${u.protocol}//${host}${u.pathname === "/" ? "" : u.pathname}`;
      if (seen.has(url)) continue;
      seen.add(url);
      out.push({ url, host, registered: isIp ? host : registeredDomain(host), tld: isIp ? "" : tld });
    } catch {
      /* ignore */
    }
  }
  return out.slice(0, 5);
}

function normalizeLookalike(s: string): string {
  return s
    .toLowerCase()
    .replace(/rn/g, "m")
    .replace(/vv/g, "w")
    .replace(/0/g, "o")
    .replace(/1/g, "l")
    .replace(/3/g, "e")
    .replace(/5/g, "s")
    .replace(/[^a-z]/g, "");
}

function levenshtein(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}

export function brandImpersonation(link: LinkInfo): string | null {
  const reg = link.registered;
  for (const domains of Object.values(BRANDS)) {
    if (domains.includes(reg)) return null; // it's the real one
  }
  const hostNorm = normalizeLookalike(link.host.replace(/\.[a-z]+$/, ""));
  const regLabel = reg.split(".")[0];
  for (const [brand, domains] of Object.entries(BRANDS)) {
    if (brand.length >= 4 && hostNorm.includes(brand)) return brand;
    if (brand.length <= 3) {
      // short brands (dhl, ups, ing, n26, dpd): require a token boundary
      const tokens = link.host.toLowerCase().split(/[.-]/);
      if (tokens.includes(brand)) return brand;
    }
    for (const d of domains) {
      const official = d.split(".")[0];
      if (official.length >= 5 && regLabel !== official && levenshtein(normalizeLookalike(regLabel), official) <= 1) return brand;
    }
  }
  return null;
}

const TACTICS: { id: string; re: RegExp; text: string; severity: Severity }[] = [
  { id: "urgency", re: /\b(urgent|immediately|within 24 ?h|today only|last chance|final notice|sofort|dringend|umgehend|innerhalb von 24|letzte (mahnung|chance))\b/i, text: "It tries to rush you. Real companies give you time.", severity: "medium" },
  { id: "account_threat", re: /\b(suspended|locked|blocked|deactivated|unusual activity|gesperrt|deaktiviert|eingeschr[äa]nkt|verd[äa]chtige aktivit[äa]t)\b/i, text: "It threatens that your account is blocked. This is a common trick to scare people.", severity: "medium" },
  { id: "verify", re: /\b(verify|confirm your|update your (details|payment|information)|best[äa]tigen sie|verifizieren|daten aktualisieren)\b/i, text: "It asks you to 'confirm' or 'update' your details. Banks and shops do not ask for this by message.", severity: "medium" },
  { id: "small_fee", re: /(\b(customs|delivery|redelivery|shipping) fee\b|\bzollgeb[üu]hr|\bversandgeb[üu]hr|\bnachporto|\bpay (only )?[€$£]\s?\d|[€$£]\s?[0-4][.,]\d\d\b)/i, text: "It asks for a small payment. Scammers use a tiny fee to get your card details.", severity: "strong" },
  { id: "gift_crypto", re: /\b(gift ?cards?|itunes card|google play card|amazon card|steam card|bitcoin|crypto|usdt|gutschein(karte)?|paysafecard)\b/i, text: "It mentions gift cards or crypto. No real company or authority asks to be paid this way.", severity: "strong" },
  { id: "family", re: /(\bnew (phone )?number\b|\bneue (handy)?nummer\b|\bmy (old )?phone (broke|is broken|fell|got stolen|was stolen|died)|\b(lost|dropped|broke) my phone\b|\b(a )?(mate|friend)'?s phone\b|\bhandy (ist )?(kaputt|ins wasser gefallen|gestohlen|weg)\b|\bvom handy (einer|eines|meiner|meines) (freundin|freundes)\b)/i, text: "It claims to be a family member with a new number or someone else's phone. This is the 'Hi Mum' scam.", severity: "strong" },
  { id: "prize", re: /(\byou('ve| have)? (won|been selected)\b|\byou are (a|the|our) winner\b|\blottery\b|\bclaim your (prize|reward)\b|\bgewonnen\b|\bgewinnspiel|\bverlosung\b|\bwurden (als \w+ )?ausgew[äa]hlt\b)/i, text: "It says you won something or were 'selected'. Prizes you never entered for are almost always a scam.", severity: "strong" },
  { id: "codes", re: /\b((push|photo|sms|mobile|chip)?tan|pin|one[- ]time (code|password)|otp|verification code|sms[- ]code|best[äa]tigungscode)\b/i, text: "It mentions a code or PIN. Never share codes sent to your phone with anyone.", severity: "strong" },
  { id: "secrecy", re: /\b(don'?t tell|keep (this|it) (secret|confidential)|sagen sie niemandem|geheim halten)\b/i, text: "It asks you to keep it secret. Scammers want to stop you from asking someone.", severity: "strong" },
  { id: "safe_account", re: /(\bsafe(ty)? account\b|\bsecure (holding )?account\b|\bsicherheitskonto\b|\bsicheres konto\b|\bsichere(n)? verwahrung\b|\bzur sicherheit ab\b|\bfor safekeeping\b|\b(hand|give) (them|it) to (our|a) courier\b|\bholt? .{0,40}(bargeld|schmuck|gold|geld) .{0,30}ab\b|\bwir holen\b)/i, text: "It asks you to move or hand over your money 'for safety'. Real banks and police never do this.", severity: "strong" },
  { id: "unusual_payment", re: /\b(western union|moneygram|vorkasse|cash courier|bargeld abheben|withdraw your savings in cash)\b/i, text: "It asks for payment in a way that can't be taken back.", severity: "strong" },
  { id: "easy_money", re: /(\bguaranteed (returns?|profit)|\bgarantierte? (rendite|gewinne?)|\b(no|ohne) risi(k|c)o?\b|\bdouble your (money|savings)\b|\bearn (up to )?[€$£]?\s?\d[\d,.]*\s?(-|–|to)?\s?[€$£]?\d*[\d,.]*\s?(eur|€|\$|£)?\s?(per|a|every)? ?(day|daily|week)\b|\b\d+\s?(-|–|bis)\s?\d+\s?(€|eur)\s?(am|pro) tag\b|\b(bis zu )?[\d.,]+\s?€ t[äa]glich\b)/i, text: "It promises easy or guaranteed money. Real jobs and investments never guarantee big profits.", severity: "strong" },
  { id: "authority_threat", re: /\b(arrest warrant|haftbefehl|you will be arrested|festnahme|pf[äa]ndung|schufa-eintrag|kaution)\b/i, text: "It threatens you with police, arrest or debt collectors to scare you into paying.", severity: "medium" },
  { id: "remote_access", re: /\b(anydesk|teamviewer|remote access|quick ?support|fernzugriff|fernwartung)\b/i, text: "It asks you to install remote-control software. This lets a stranger control your device.", severity: "strong" },
];

// A real one-time-code or PIN notice tells you the code and warns you not to share it.
// Only treat codes as a strong warning when the message asks you to hand one over.
const ASKS_FOR_CODE = /\b(reply with|send (us|me)( the| your)? (code|pin)|tell (us|me|our \w+)( the)? code|read (out|us)|give (us|me)( the)? code|enter (the|your) (code|pin|tan) (on|at|here)|nennen sie|teilen sie .{0,30}mit|geben sie .{0,30}(code|tan|pin) (an|durch)|schicken sie .{0,20}(code|tan|pin)|antworten sie mit)\b/i;
const DONT_SHARE = /\b(never share|don'?t share|do not share|never ask (you )?for|niemals weiter|nicht weiter|niemandem weiter|in einem separaten brief|will never ask)\b/i;

export function textSignals(text: string): Signal[] {
  const out: Signal[] = TACTICS.filter((t) => t.re.test(text)).map((t) => ({ id: t.id, severity: t.severity, text: t.text }));
  const i = out.findIndex((s) => s.id === "codes");
  if (i >= 0 && !ASKS_FOR_CODE.test(text)) {
    out[i] = DONT_SHARE.test(text)
      ? { id: "code_notice", severity: "good", text: "It only tells you a code or PIN and warns you not to share it. Real code messages look like this." }
      : { id: "codes", severity: "weak", text: "It mentions a code or PIN. Never share codes sent to your phone with anyone." };
  }
  return out;
}

export function linkSignals(links: LinkInfo[]): Signal[] {
  const s: Signal[] = [];
  for (const l of links) {
    const brand = brandImpersonation(l);
    if (brand) {
      const name = BRAND_NAMES[brand] ?? brand.charAt(0).toUpperCase() + brand.slice(1);
      s.push({ id: "impersonation", severity: "strong", text: `The link pretends to be ${name}, but "${l.registered}" is not ${name}'s real website.` });
    }
    if (SHORTENERS.has(l.registered) || SHORTENERS.has(l.host)) {
      s.push({ id: "shortener", severity: "medium", text: "The link is shortened, so you can't see where it really goes." });
    }
    if (RISKY_TLDS.has(l.tld)) {
      s.push({ id: "risky_tld", severity: "medium", text: `The website ends in ".${l.tld}", an ending often used for scam sites.` });
    }
    if (/^\d+\.\d+\.\d+\.\d+$/.test(l.host)) {
      s.push({ id: "ip_host", severity: "strong", text: "The link is a string of numbers instead of a name. Real companies never do this." });
    }
    if ((l.registered.match(/-/g) || []).length >= 2) {
      s.push({ id: "many_hyphens", severity: "weak", text: "The web address has many dashes, which is typical for fake sites." });
    }
    if (l.url.startsWith("http://")) {
      s.push({ id: "no_https", severity: "weak", text: "The link is not secure (no https)." });
    }
  }
  // de-duplicate by id
  const seen = new Set<string>();
  return s.filter((x) => (seen.has(x.id) ? false : (seen.add(x.id), true)));
}

async function fetchWithTimeout(url: string, ms: number, init?: RequestInit) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(t);
  }
}

// Domain registration date via RDAP (public, free, no key).
export async function domainAgeDays(registered: string): Promise<number | undefined> {
  try {
    const r = await fetchWithTimeout(`https://rdap.org/domain/${encodeURIComponent(registered)}`, 2500, {
      headers: { accept: "application/rdap+json" },
    });
    if (!r.ok) return undefined;
    const j = (await r.json()) as { events?: { eventAction: string; eventDate: string }[] };
    const reg = j.events?.find((e) => e.eventAction === "registration");
    if (!reg) return undefined;
    return Math.floor((Date.now() - new Date(reg.eventDate).getTime()) / 86_400_000);
  } catch {
    return undefined;
  }
}

// Fetch the page (3s limit) and look for forms asking for passwords or card details.
export async function pageSignals(url: string): Promise<{ signals: Signal[]; text?: string }> {
  try {
    const r = await fetchWithTimeout(url, 3000, { redirect: "follow", headers: { "user-agent": "Mozilla/5.0 (compatible; ScamCheck/0.1)" } });
    // Blocked or broken pages (bot protection, 403, 500) tell us nothing; don't feed their text to the model.
    if (!r.ok) return { signals: [] };
    const html = (await r.text()).slice(0, 200_000);
    const signals: Signal[] = [];
    if (/type=["']?password/i.test(html)) signals.push({ id: "password_form", severity: "medium", text: "The page asks for a password." });
    if (/(card ?number|cardnumber|cc-number|kartennummer|cvv|cvc|security code|pr[üu]fziffer)/i.test(html))
      signals.push({ id: "card_form", severity: "strong", text: "The page asks for your bank card details." });
    const finalReg = registeredDomain(new URL(r.url).hostname);
    if (finalReg !== registeredDomain(new URL(url).hostname))
      signals.push({ id: "redirect", severity: "medium", text: `The link secretly sends you on to a different website (${finalReg}).` });
    const text = html
      .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 1500);
    return { signals, text };
  } catch {
    return { signals: [] };
  }
}

export async function collectSignals(input: string, opts: { network?: boolean } = {}): Promise<SignalReport> {
  const links = extractLinks(input);
  const signals: Signal[] = [...linkSignals(links), ...textSignals(input)];
  let ageDays: number | undefined;
  let pageText: string | undefined;
  const first = links[0];
  if (first && opts.network !== false) {
    const [age, page] = await Promise.all([domainAgeDays(first.registered), pageSignals(first.url)]);
    ageDays = age;
    pageText = page.text;
    signals.push(...page.signals);
    if (age !== undefined) {
      if (age < 30) signals.push({ id: "new_domain", severity: "strong", text: `This website was created only ${age} day${age === 1 ? "" : "s"} ago. Scam sites are usually brand new.` });
      else if (age < 180) signals.push({ id: "young_domain", severity: "medium", text: `This website is only ${Math.round(age / 30)} months old.` });
      else if (age > 365 * 5) signals.push({ id: "old_domain", severity: "good", text: `This website has existed for over ${Math.floor(age / 365)} years.` });
    }
  }
  return { links, signals, domainAgeDays: ageDays, pageText };
}
