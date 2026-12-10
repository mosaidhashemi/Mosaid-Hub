import { Analytics } from "@vercel/analytics/next";
import { ServiceWorker } from "@/components/ServiceWorker";
import type { Metadata, Viewport } from "next";
import { MiniPlayer } from "@/components/music/MiniPlayer";
import { MusicPlayerProvider } from "@/components/music/MusicPlayerProvider";
import { BRAND, SITE_URL } from "@/lib/brand";
import { THEME_INIT_SCRIPT } from "@/lib/theme";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: BRAND.full,
    template: `%s · ${BRAND.full}`,
  },
  description: BRAND.description,
  openGraph: { type: "website", siteName: BRAND.full, locale: "de_DE" },
  twitter: { card: "summary_large_image" },
  // iPhone/iPad: „Zum Home-Bildschirm“ öffnet den Hub als Vollbild-App
  appleWebApp: { capable: true, title: BRAND.full, statusBarStyle: "black" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  // Handy: Leiste unten berücksichtigt die Home-Leiste des iPhones (safe-area)
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eef2fa" },
    { media: "(prefers-color-scheme: dark)", color: "#070a14" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // data-theme wird vor dem ersten Bild per Script gesetzt (hell/dunkel ohne Aufblitzen)
    <html lang="de" data-theme="dark" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">
        {/* Der Player sitzt im Root-Layout, damit Musik bei Seitenwechseln weiterläuft */}
        <MusicPlayerProvider>
          {children}
          <MiniPlayer />
        </MusicPlayerProvider>
        {/* Statistik ohne Cookies */}
        <Analytics />
        <ServiceWorker />
      </body>
    </html>
  );
}
