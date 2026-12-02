// Bite-sized scam lessons for the Learn area. Plain words, English + German.
// Example pictures are made-up demo samples (public/learn/*.webp), each marked "DEMO SAMPLE".

export type Lang = "en" | "de";
type T = Record<Lang, string>;
type TL = Record<Lang, string[]>;

export interface Lesson {
  id: string;
  emoji: string;
  title: T;
  story: T; // what happens, 1-2 sentences
  signs: TL; // warning signs
  todo: TL; // what to do
  rule: T; // the one thing to remember
  image: string;
  imageAlt: T;
  keywords: string[]; // to match a check result to this lesson (lowercase)
}

export const LESSONS: Lesson[] = [
  {
    id: "parcel",
    emoji: "📦",
    title: { en: "The parcel fee text", de: "Die Paket-Gebühr-SMS" },
    story: {
      en: "You get a text saying a parcel is waiting and you must pay a small fee. The link leads to a fake page that steals your card details.",
      de: "Sie bekommen eine SMS: Ein Paket wartet, Sie sollen eine kleine Gebühr zahlen. Der Link führt zu einer falschen Seite, die Ihre Kartendaten stiehlt.",
    },
    signs: {
      en: ["A tiny fee, like £1.99 or €2.49", "A deadline: \"pay within 24 hours\"", "A strange web address, not the real delivery company", "You were not expecting a parcel"],
      de: ["Eine kleine Gebühr, z. B. 2,49 €", "Zeitdruck: \"innerhalb von 48 Stunden\"", "Eine seltsame Internetadresse statt der echten Paketfirma", "Sie erwarten gar kein Paket"],
    },
    todo: {
      en: ["Do not click the link.", "If you expect a parcel, open the delivery company's app or website yourself.", "Delete the text."],
      de: ["Klicken Sie nicht auf den Link.", "Erwarten Sie ein Paket, öffnen Sie selbst die App oder Webseite der Paketfirma.", "Löschen Sie die SMS."],
    },
    rule: {
      en: "Delivery companies don't ask for fees by text with a link.",
      de: "Paketdienste fordern keine Gebühren per SMS mit Link.",
    },
    image: "/learn/01-sms-parcel-fee-en.webp",
    imageAlt: { en: "Demo text message asking for a £1.99 customs fee", de: "Demo-SMS mit Zollgebühr von 1,99 £" },
    keywords: ["parcel", "delivery", "paket", "customs", "zustell", "courier", "sendung", "zoll"],
  },
  {
    id: "bank",
    emoji: "🏦",
    title: { en: "The bank \"safe account\"", de: "Das \"sichere Konto\" der Bank" },
    story: {
      en: "Someone pretends to be your bank's fraud team. They say your money is in danger and you must move it to a \"safe account\". That account belongs to the criminals.",
      de: "Jemand gibt sich als Betrugsabteilung Ihrer Bank aus. Ihr Geld sei in Gefahr, Sie sollen es auf ein \"sicheres Konto\" überweisen. Das Konto gehört den Betrügern.",
    },
    signs: {
      en: ["They ask you to move or transfer money", "They give you a phone number to call", "They make you scared and rushed", "They ask for codes, PINs or passwords"],
      de: ["Man bittet Sie, Geld zu überweisen oder zu verschieben", "Man nennt Ihnen eine Nummer zum Zurückrufen", "Man macht Ihnen Angst und Druck", "Man fragt nach Codes, PIN oder Passwort"],
    },
    todo: {
      en: ["Do not move any money.", "Call your bank on the number on the back of your card.", "Never share a code from a text message."],
      de: ["Überweisen Sie kein Geld.", "Rufen Sie Ihre Bank unter der Nummer auf Ihrer Karte an.", "Geben Sie nie einen Code aus einer SMS weiter."],
    },
    rule: {
      en: "A real bank never asks you to move money to keep it safe.",
      de: "Eine echte Bank bittet Sie nie, Geld zum Schutz zu überweisen.",
    },
    image: "/learn/03-sms-bank-safe-account-en.webp",
    imageAlt: { en: "Demo text from a fake bank fraud team", de: "Demo-SMS einer falschen Bank-Betrugsabteilung" },
    keywords: ["safe account", "secure account", "holding account", "sicheres konto", "fraud team", "bank"],
  },
  {
    id: "family",
    emoji: "👩‍👦",
    title: { en: "\"Hi Mum, this is my new number\"", de: "\"Hallo Mama, das ist meine neue Nummer\"" },
    story: {
      en: "A message from an unknown number says it is your child or grandchild with a new phone. Soon they need money urgently, paid to someone else's account.",
      de: "Eine Nachricht von unbekannter Nummer: Ihr Kind oder Enkel habe ein neues Handy. Bald braucht es dringend Geld, auf ein fremdes Konto.",
    },
    signs: {
      en: ["A new number you don't know", "They don't say their name first", "Money is needed today", "They can't talk on the phone"],
      de: ["Eine neue, unbekannte Nummer", "Der Name wird nicht zuerst genannt", "Das Geld wird heute gebraucht", "Telefonieren geht angeblich nicht"],
    },
    todo: {
      en: ["Do not send money.", "Call your child on their old number you already have.", "Ask a question only they would know."],
      de: ["Schicken Sie kein Geld.", "Rufen Sie Ihr Kind unter der alten, bekannten Nummer an.", "Stellen Sie eine Frage, die nur Ihr Kind beantworten kann."],
    },
    rule: {
      en: "New number + money request = call the old number first.",
      de: "Neue Nummer + Geldbitte = erst die alte Nummer anrufen.",
    },
    image: "/learn/04-whatsapp-hi-mum-en.webp",
    imageAlt: { en: "Demo WhatsApp chat: 'Hi Mum, new number'", de: "Demo-WhatsApp: 'Hallo Mama, neue Nummer'" },
    keywords: ["hi mum", "new number", "neue nummer", "family", "familie", "child", "grandchild", "enkel", "daughter", "tochter", "sohn", "enkeltrick"],
  },
  {
    id: "police",
    emoji: "👮",
    title: { en: "The fake police officer", de: "Der falsche Polizist" },
    story: {
      en: "Someone says they are the police. Burglars or your bank are after your money, so they will \"keep it safe\" for you. They come to collect cash or jewellery.",
      de: "Jemand sagt, er sei von der Polizei. Einbrecher oder Ihre Bank seien hinter Ihrem Geld her, man wolle es \"sicher verwahren\". Dann wird Bargeld oder Schmuck abgeholt.",
    },
    signs: {
      en: ["They want your cash, gold or jewellery", "They say: tell nobody, not even family", "They say your bank can't be trusted", "The call or text comes out of the blue"],
      de: ["Man will Bargeld, Gold oder Schmuck", "Man sagt: Erzählen Sie niemandem davon", "Man sagt, Ihrer Bank sei nicht zu trauen", "Anruf oder SMS kommen völlig unerwartet"],
    },
    todo: {
      en: ["Hang up or ignore it.", "Call the police yourself on 110 (Germany) or 999 (UK).", "Tell a family member."],
      de: ["Legen Sie auf oder ignorieren Sie es.", "Rufen Sie selbst die 110 an.", "Erzählen Sie es einem Familienmitglied."],
    },
    rule: {
      en: "The police never collect money or valuables from your home.",
      de: "Die Polizei holt nie Geld oder Wertsachen bei Ihnen ab.",
    },
    image: "/learn/05-sms-falsche-polizei-de.webp",
    imageAlt: { en: "Demo text from fake police (German)", de: "Demo-SMS der falschen Polizei" },
    keywords: ["police", "polizei", "officer", "kommissar", "polizist"],
  },
  {
    id: "investment",
    emoji: "📈",
    title: { en: "Get-rich-quick investments", de: "Schnell-reich-Geldanlagen" },
    story: {
      en: "An ad or email promises big, safe profits from crypto or \"AI trading\", often with a famous face. After you pay in, the money is gone.",
      de: "Werbung oder E-Mail verspricht hohe, sichere Gewinne mit Krypto oder \"KI-Handel\", oft mit einem Promi. Nach der Einzahlung ist das Geld weg.",
    },
    signs: {
      en: ["\"Guaranteed\" profits with \"no risk\"", "A famous person seems to recommend it", "Only a few places left, act now", "An \"account manager\" calls you"],
      de: ["\"Garantierte\" Gewinne \"ohne Risiko\"", "Ein Promi scheint es zu empfehlen", "Nur noch wenige Plätze, sofort handeln", "Ein \"Kundenbetreuer\" ruft Sie an"],
    },
    todo: {
      en: ["Do not pay anything in.", "Never let anyone control your computer.", "Talk to your bank or a family member first."],
      de: ["Zahlen Sie nichts ein.", "Lassen Sie niemanden Ihren Computer steuern.", "Sprechen Sie vorher mit Ihrer Bank oder Familie."],
    },
    rule: {
      en: "If it's guaranteed and fast, it's a scam.",
      de: "Garantiert und schnell? Dann ist es Betrug.",
    },
    image: "/learn/06-email-crypto-investment-en.webp",
    imageAlt: { en: "Demo email promising 300% crypto returns", de: "Demo-E-Mail mit 300 % Krypto-Rendite" },
    keywords: ["invest", "crypto", "krypto", "trading", "bitcoin", "returns", "rendite", "geldanlage", "profit"],
  },
  {
    id: "romance",
    emoji: "💔",
    title: { en: "The online sweetheart", de: "Die Online-Liebe" },
    story: {
      en: "Someone you met online is loving and kind for weeks. You have never met in person. Then there's an emergency, and they need money or gift cards.",
      de: "Jemand aus dem Internet ist wochenlang liebevoll. Sie haben sich nie getroffen. Dann gibt es einen Notfall, und man braucht Geld oder Gutscheinkarten.",
    },
    signs: {
      en: ["You have never met or video-called", "They work far away (oil rig, army, abroad)", "They ask for gift cards or money", "They ask you to keep it secret"],
      de: ["Kein Treffen, kein Videoanruf", "Arbeitet weit weg (Bohrinsel, Militär, Ausland)", "Bittet um Gutscheinkarten oder Geld", "Bittet Sie, es geheim zu halten"],
    },
    todo: {
      en: ["Never send money or gift card codes.", "Talk to someone you trust about it.", "Stop replying if they keep asking."],
      de: ["Schicken Sie nie Geld oder Gutschein-Codes.", "Sprechen Sie mit einer Vertrauensperson.", "Antworten Sie nicht mehr, wenn weiter gefragt wird."],
    },
    rule: {
      en: "Never send money to someone you haven't met in person.",
      de: "Schicken Sie nie Geld an jemanden, den Sie nie getroffen haben.",
    },
    image: "/learn/11-whatsapp-romance-en.webp",
    imageAlt: { en: "Demo chat asking for gift cards", de: "Demo-Chat mit Bitte um Gutscheinkarten" },
    keywords: ["romance", "romanc", "love", "liebe", "darling", "dating", "partner", "gift card", "gutschein"],
  },
  {
    id: "techsupport",
    emoji: "💻",
    title: { en: "The \"virus\" warning", de: "Die \"Virus\"-Warnung" },
    story: {
      en: "A scary message pops up: your computer is infected, call this number now. The \"support\" person wants to get into your computer and take payment.",
      de: "Eine Warnung erscheint: Ihr Computer sei infiziert, rufen Sie sofort an. Der \"Support\" will auf Ihren Computer zugreifen und Geld kassieren.",
    },
    signs: {
      en: ["A pop-up with a phone number", "Big red warnings and alarm sounds", "\"Don't close this window\"", "They ask you to install an app"],
      de: ["Ein Fenster mit Telefonnummer", "Große rote Warnungen, Alarmton", "\"Schließen Sie dieses Fenster nicht\"", "Man bittet Sie, eine App zu installieren"],
    },
    todo: {
      en: ["Don't call the number.", "Close the browser. If it won't close, restart the computer.", "Never let a stranger control your computer."],
      de: ["Rufen Sie die Nummer nicht an.", "Schließen Sie den Browser. Geht das nicht, Computer neu starten.", "Lassen Sie nie Fremde Ihren Computer steuern."],
    },
    rule: {
      en: "Real warnings never ask you to call a phone number.",
      de: "Echte Warnungen fordern nie zum Anrufen auf.",
    },
    image: "/learn/09-web-tech-support-popup-en.webp",
    imageAlt: { en: "Demo fake virus pop-up", de: "Demo falsche Virus-Warnung" },
    keywords: ["tech support", "tech-support", "virus", "remote", "infected", "microsoft", "windows", "popup", "pop-up", "computer", "trojan"],
  },
  {
    id: "shop",
    emoji: "🛒",
    title: { en: "The too-good-to-be-true shop", de: "Der zu-gut-um-wahr-zu-sein-Shop" },
    story: {
      en: "A shop online has huge discounts on brand items. You pay, but nothing arrives, or your card details are stolen.",
      de: "Ein Online-Shop hat riesige Rabatte auf Markenware. Sie zahlen, aber es kommt nichts an, oder Ihre Kartendaten werden gestohlen.",
    },
    signs: {
      en: ["Prices 70–90% off", "A countdown clock to rush you", "Bank transfer only, no safe payment", "No real company address or phone"],
      de: ["Preise 70–90 % günstiger", "Ein Countdown setzt Sie unter Druck", "Nur Vorkasse per Überweisung", "Keine echte Firmenadresse oder Telefonnummer"],
    },
    todo: {
      en: ["Don't pay by bank transfer to a shop you don't know.", "Check the web address here on CheckFirst first.", "Buy from shops you already know."],
      de: ["Keine Überweisung an unbekannte Shops.", "Prüfen Sie die Adresse vorher hier bei CheckFirst.", "Kaufen Sie bei Shops, die Sie kennen."],
    },
    rule: {
      en: "If the price is too good to be true, it is.",
      de: "Ist der Preis zu gut, um wahr zu sein, ist er es auch.",
    },
    image: "/learn/08-web-fake-shop-en.webp",
    imageAlt: { en: "Demo fake shop with 85% off", de: "Demo-Fake-Shop mit 85 % Rabatt" },
    keywords: ["shop", "store", "discount", "rabatt", "fake website", "online-shop", "online shop", "too good", "bargain"],
  },
];

export function getLesson(id: string) {
  return LESSONS.find((l) => l.id === id);
}

// Rotates every week so the Learn page has a fresh "Scam of the week".
export function scamOfTheWeek(now = new Date()) {
  const week = Math.floor(now.getTime() / (7 * 24 * 3600 * 1000));
  return LESSONS[week % LESSONS.length];
}

const MATCH_ORDER = ["police", "family", "romance", "investment", "techsupport", "parcel", "shop", "bank"];

// Match a check result to a lesson. Looks at the scam type first, then the reasons.
export function matchLesson(v: { scamType?: string; reasons?: string[]; rating?: string }) {
  if (v.rating === "low") return undefined;
  const texts = [v.scamType ?? "", (v.reasons ?? []).join(" ")].map((s) => s.toLowerCase());
  for (const t of texts) {
    if (!t || t === "none") continue;
    // Most specific first: "bank" shows up in many scams, so it is checked last.
    const hit = MATCH_ORDER.map((id) => getLesson(id)!).find((l) => l.keywords.some((k) => t.includes(k)));
    if (hit) return hit;
  }
  return undefined;
}

export interface QuizItem {
  image: string;
  scam: boolean;
  what: T; // short caption: what kind of message this is
  why: T; // the explanation after answering
  lesson?: string;
}

export const QUIZ: QuizItem[] = [
  {
    image: "/learn/01-sms-parcel-fee-en.webp",
    scam: true,
    what: { en: "A text about a parcel", de: "Eine SMS zu einem Paket" },
    why: {
      en: "A tiny fee, a 24-hour deadline and a strange web address. Delivery companies don't do this.",
      de: "Kleine Gebühr, 24-Stunden-Frist und eine seltsame Internetadresse. So arbeiten Paketdienste nicht.",
    },
    lesson: "parcel",
  },
  {
    image: "/learn/13-sms-doctor-reminder-genuine-en.webp",
    scam: false,
    what: { en: "A text from a doctor's surgery", de: "Eine SMS von der Arztpraxis" },
    why: {
      en: "No link, no money, no rush. It tells you to call the number you already have. That's how real reminders look.",
      de: "Kein Link, kein Geld, keine Eile. Sie sollen die Nummer anrufen, die Sie schon haben. So sehen echte Erinnerungen aus.",
    },
  },
  {
    image: "/learn/04-whatsapp-hi-mum-en.webp",
    scam: true,
    what: { en: "A WhatsApp from \"your daughter\"", de: "Eine WhatsApp \"von Ihrer Tochter\"" },
    why: {
      en: "New number, money needed today, paid to a stranger's account, and \"please don't call\". Call her old number.",
      de: "Neue Nummer, Geld heute, auf ein fremdes Konto, und \"bitte nicht anrufen\". Rufen Sie die alte Nummer an.",
    },
    lesson: "family",
  },
  {
    image: "/learn/15-email-order-shipped-genuine-en.webp",
    scam: false,
    what: { en: "An email about an order", de: "Eine E-Mail zu einer Bestellung" },
    why: {
      en: "It matches something you ordered, asks for nothing, and tells you to sign in on the shop's own website yourself.",
      de: "Sie passt zu Ihrer Bestellung, verlangt nichts und sagt, Sie sollen sich selbst auf der Shop-Seite anmelden.",
    },
  },
  {
    image: "/learn/09-web-tech-support-popup-en.webp",
    scam: true,
    what: { en: "A warning on your screen", de: "Eine Warnung auf dem Bildschirm" },
    why: {
      en: "A web page can't scan your computer. A scary warning with a phone number is always a scam.",
      de: "Eine Webseite kann Ihren Computer nicht prüfen. Eine Warnung mit Telefonnummer ist immer Betrug.",
    },
    lesson: "techsupport",
  },
  {
    image: "/learn/14-whatsapp-familie-genuine-de.webp",
    scam: false,
    what: { en: "A WhatsApp from a saved contact (German)", de: "Eine WhatsApp von einem gespeicherten Kontakt" },
    why: {
      en: "A saved contact, a normal chat, no money and no rush. Not every family message is a scam.",
      de: "Gespeicherter Kontakt, normales Gespräch, kein Geld, keine Eile. Nicht jede Familien-Nachricht ist Betrug.",
    },
  },
  {
    image: "/learn/11-whatsapp-romance-en.webp",
    scam: true,
    what: { en: "A message from an online friend", de: "Eine Nachricht von einer Online-Bekanntschaft" },
    why: {
      en: "Gift card codes, a sudden emergency abroad, and \"don't tell your son\". Never send money to someone you haven't met.",
      de: "Gutschein-Codes, ein plötzlicher Notfall im Ausland und \"erzähl es nicht deinem Sohn\". Nie Geld an Unbekannte schicken.",
    },
    lesson: "romance",
  },
  {
    image: "/learn/12-email-abo-zahlung-de.webp",
    scam: true,
    what: { en: "An email about a failed payment (German)", de: "Eine E-Mail zu einer fehlgeschlagenen Zahlung" },
    why: {
      en: "The sender's address doesn't match the real service, it threatens to close your account, and the link asks for card details.",
      de: "Die Absenderadresse passt nicht zum echten Dienst, man droht mit Sperrung, und der Link fragt nach Kartendaten.",
    },
  },
];

export const UI = {
  learnTitle: { en: "Learn to spot scams", de: "Betrug erkennen lernen" },
  learnLead: { en: "Short lessons, about two minutes each.", de: "Kurze Lektionen, je etwa zwei Minuten." },
  ofWeek: { en: "Scam of the week", de: "Betrug der Woche" },
  quizBtn: { en: "🕵️ Play \"Spot the fake\"", de: "🕵️ \"Erkenne die Fälschung\" spielen" },
  quizLead: { en: "8 real-looking messages. Can you tell which are scams?", de: "8 echt wirkende Nachrichten. Erkennen Sie den Betrug?" },
  allLessons: { en: "All lessons", de: "Alle Lektionen" },
  open: { en: "Open lesson →", de: "Lektion öffnen →" },
  what: { en: "What happens", de: "Was passiert" },
  signs: { en: "Warning signs", de: "Warnzeichen" },
  todo: { en: "What to do", de: "Was tun" },
  remember: { en: "Remember", de: "Merken Sie sich" },
  example: { en: "Example (made up for this lesson)", de: "Beispiel (für diese Lektion erfunden)" },
  read: { en: "🔊 Read it to me", de: "🔊 Vorlesen" },
  back: { en: "← All lessons", de: "← Alle Lektionen" },
  home: { en: "← Back to checking", de: "← Zurück zum Prüfen" },
  check: { en: "📩 Check something now", de: "📩 Jetzt etwas prüfen" },
  quizTitle: { en: "Spot the fake", de: "Erkenne die Fälschung" },
  qOf: { en: "Message {n} of {t}", de: "Nachricht {n} von {t}" },
  isIt: { en: "Is this a scam?", de: "Ist das Betrug?" },
  scam: { en: "⛔ Scam", de: "⛔ Betrug" },
  real: { en: "✓ Looks real", de: "✓ Wirkt echt" },
  right: { en: "Well spotted!", de: "Gut erkannt!" },
  wrong: { en: "Not quite.", de: "Nicht ganz." },
  itWas: { en: "This one is", de: "Das hier ist" },
  aScam: { en: "a scam.", de: "Betrug." },
  genuine: { en: "genuine.", de: "echt." },
  next: { en: "Next →", de: "Weiter →" },
  finish: { en: "See my score", de: "Ergebnis zeigen" },
  scoreTitle: { en: "You spotted {s} of {t}", de: "Sie haben {s} von {t} erkannt" },
  scoreGood: { en: "Great eyes! Share this with someone you care about.", de: "Sehr gut! Teilen Sie das mit jemandem, der Ihnen wichtig ist." },
  scoreOk: { en: "Good start. The lessons below will help.", de: "Guter Anfang. Die Lektionen helfen Ihnen weiter." },
  again: { en: "Play again", de: "Nochmal spielen" },
  learnMore: { en: "Learn about this scam →", de: "Mehr über diesen Betrug →" },
  demo: { en: "All examples are made up. Names, numbers and links are fictional.", de: "Alle Beispiele sind erfunden. Namen, Nummern und Links sind fiktiv." },
  share: { en: "👨‍👩‍👧 Share with family", de: "👨‍👩‍👧 Mit der Familie teilen" },
};

export function t(x: T, lang: Lang, vars?: Record<string, string | number>) {
  let s = x[lang];
  for (const [k, v] of Object.entries(vars ?? {})) s = s.replace(`{${k}}`, String(v));
  return s;
}
