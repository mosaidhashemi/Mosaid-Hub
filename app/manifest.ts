import type { MetadataRoute } from "next";
import { BRAND } from "@/lib/brand";

/** Web-App-Manifest: „Zum Home-Bildschirm hinzufügen“ startet den Hub wie eine App. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: BRAND.full,
    short_name: BRAND.full,
    description: BRAND.description,
    lang: "de",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#070a14",
    theme_color: "#070a14",
    categories: ["productivity", "photo", "music"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // Lange auf das App-Symbol drücken → direkt dorthin springen
    shortcuts: [
      { name: "Prompts", url: "/?type=prompt", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Prompt-Studio", url: "/studio", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Musik", url: "/?type=music", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Video-Analyse importieren", url: "/admin/import", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Verwaltung", url: "/admin", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
