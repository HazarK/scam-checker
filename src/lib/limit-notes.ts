// Shown on the result screen when a cost limit was hit (see limits.ts). Safe to import in the browser.
export const LIMIT_NOTES: Record<"person" | "daily", { en: string; de: string }> = {
  person: {
    en: "You have done many checks in a short time, so this result uses our automatic checks only, without AI. Please try again in an hour for a full check.",
    de: "Sie haben in kurzer Zeit viele Prüfungen gemacht. Dieses Ergebnis nutzt deshalb nur unsere automatischen Prüfungen, ohne KI. In einer Stunde ist wieder eine volle Prüfung möglich.",
  },
  daily: {
    en: "Today's AI checks are used up, so this result uses our automatic checks only. Full checks start again tomorrow.",
    de: "Die KI-Prüfungen für heute sind aufgebraucht. Dieses Ergebnis nutzt deshalb nur unsere automatischen Prüfungen. Morgen sind wieder volle Prüfungen möglich.",
  },
};
