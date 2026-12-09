/** Nur Ziele innerhalb dieser Website zulassen (kein //andere-seite.de). */
export function safeNext(value: string | null | undefined, fallback = "/") {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  return value;
}
