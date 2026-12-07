import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Mosaid Hub",
    template: "%s · Mosaid Hub",
  },
  description: "Meine persönliche Bibliothek für Prompts, Bilder, Videos und Daten.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
