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
    // Android: „Teilen → Creative Hub“ für Fotos, Videos, Musik, Texte und Links (Service Worker nimmt sie an)
    share_target: {
      action: "/teilen/empfang",
      method: "POST",
      enctype: "multipart/form-data",
      params: {
        title: "title",
        text: "text",
        url: "url",
        files: [{ name: "media", accept: ["image/*", "video/*", "audio/*", ".mp3", ".m4a", ".wav", ".pdf", ".txt", ".md", ".json", ".csv"] }],
      },
    },
    // Lange auf das App-Symbol drücken → direkt dorthin springen
    shortcuts: [
      { name: "Link speichern", url: "/links?neu=1", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Prompts", url: "/?type=prompt", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Prompt-Studio", url: "/studio", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Musik", url: "/?type=music", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Video-Analyse importieren", url: "/admin/import", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Verwaltung", url: "/admin", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
