import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/brand";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Verwaltung, Schnittstellen und Einbett-Ansicht nicht indexieren
      disallow: ["/admin", "/api/", "/studio", "/embed", "/auth/", "/go/"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
