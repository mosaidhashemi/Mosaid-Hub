import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/brand";

/** Öffentlich sind nur Startseite und Rechtliches – alles andere braucht eine Anmeldung. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/ki-hinweis`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE_URL}/impressum`, changeFrequency: "yearly", priority: 0.1 },
    { url: `${SITE_URL}/datenschutz`, changeFrequency: "yearly", priority: 0.1 },
  ];
}
