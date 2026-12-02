// Mask personal data before text is sent to any model. Links are kept.
export function maskPersonalData(text: string): string {
  return text
    .replace(/\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){3,7}(?:\s?[A-Z0-9]{1,4})?\b/g, "[IBAN]")
    .replace(/\b(?:\d[ -]?){13,19}\b/g, "[CARD NUMBER]")
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[EMAIL]")
    .replace(/(?:\+|00)\d[\d\s/-]{7,}\d|\b0\d{2,4}[\s/-]?\d{3,}[\s/-]?\d{0,6}\b/g, "[PHONE]");
}
