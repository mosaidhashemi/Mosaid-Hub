/** Prompt-Vorlagen: Platzhalter wie {{produkt}} oder {{ stil }} erkennen und ausfüllen. */
const PLACEHOLDER = /\{\{\s*([\p{L}\p{N}_ -]{1,40}?)\s*\}\}/gu;

/** Namen aller Platzhalter (ohne Doppelte, in Reihenfolge des Auftretens). */
export function templateVariables(text: string | null | undefined): string[] {
  if (!text) return [];
  const names = new Set<string>();
  for (const match of text.matchAll(PLACEHOLDER)) names.add(match[1].trim());
  return Array.from(names);
}

/** Platzhalter durch Werte ersetzen; leere Werte lassen den Platzhalter stehen. */
export function fillTemplate(text: string, values: Record<string, string>): string {
  return text.replace(PLACEHOLDER, (whole, name: string) => {
    const value = values[name.trim()];
    return value && value.trim() ? value.trim() : whole;
  });
}
