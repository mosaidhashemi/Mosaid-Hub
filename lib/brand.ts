/** Name der Marke – hier zentral änderbar. */
export const BRAND = {
  primary: "CREATIVE",
  secondary: "HUB",
  full: "Creative Hub",
  description: "Meine persönliche Bibliothek für KI-Prompts, Bilder, Videos, Musik, Skills und Repos.",
};

/**
 * Öffentliche Hauptadresse (für Sitemap, RSS, Vorschaubilder).
 * NEXT_PUBLIC_SITE_URL hat Vorrang, sonst die Produktionsadresse von Vercel.
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "") ||
  (process.env.NODE_ENV === "production" ? "https://mosaid-hub.vercel.app" : "http://localhost:3000")
).replace(/\/$/, "");
