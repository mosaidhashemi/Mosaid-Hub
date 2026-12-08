import { ImageResponse } from "next/og";
import { BRAND } from "@/lib/brand";

export const alt = BRAND.full;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Standard-Vorschaubild der Website. */
export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 80,
          color: "white",
          background: "linear-gradient(135deg, #070a14 0%, #10183a 55%, #2a1650 100%)",
        }}
      >
        <div style={{ display: "flex", gap: 24, fontSize: 110, fontWeight: 800, letterSpacing: 6 }}>
          <span style={{ display: "flex" }}>{BRAND.primary}</span>
          <span style={{ display: "flex", color: "#a78bfa" }}>{BRAND.secondary}</span>
        </div>
        <div style={{ display: "flex", marginTop: 28, fontSize: 38, color: "rgba(255,255,255,0.75)", maxWidth: 900 }}>
          {BRAND.description}
        </div>
        <div style={{ display: "flex", gap: 14, marginTop: 48, fontSize: 28, color: "#7dd3fc" }}>
          Prompts · Bilder · Videos · Musik · Skills · Repos
        </div>
      </div>
    ),
    size,
  );
}
