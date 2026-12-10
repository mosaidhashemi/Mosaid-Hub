import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async redirects() {
    return [
      { source: "/bibliothek", destination: "/", permanent: false },
      {
        // Alte Vercel-Adresse → eigene Domain (API, MCP und Einbettungen bleiben unter beiden Adressen erreichbar)
        source: "/:path((?!api/|embed|_next/).*)",
        has: [{ type: "host", value: "mosaid-hub.vercel.app" }],
        destination: "https://mosaidhub.com/:path",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        // Standard: Seiten dürfen nur von dieser Website selbst eingebettet werden
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      {
        // Die Embed-Ansicht darf in jede deiner Websites eingebunden werden
        source: "/embed",
        headers: [{ key: "Content-Security-Policy", value: "frame-ancestors *" }],
      },
      {
        // Service Worker immer frisch laden, damit Updates sofort greifen
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
      {
        source: "/embed.js",
        headers: [
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "Cache-Control", value: "public, max-age=3600" },
        ],
      },
    ];
  },
};

export default nextConfig;
