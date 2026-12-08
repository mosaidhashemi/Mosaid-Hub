import type { LegalInfo } from "@/lib/types";

/** Sind die Pflichtangaben fürs Impressum vorhanden? */
export function hasRequiredLegal(legal: LegalInfo | null | undefined) {
  return Boolean(legal?.name && legal.street && legal.zip_city && legal.email);
}

/** Anschrift als Zeilen (für Impressum und Datenschutz). */
export function addressLines(legal: LegalInfo): string[] {
  return [legal.company, legal.name, legal.street, legal.zip_city, legal.country].filter(
    (line): line is string => Boolean(line && line.trim()),
  );
}
