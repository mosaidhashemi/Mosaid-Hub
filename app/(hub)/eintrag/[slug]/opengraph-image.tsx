import { ImageResponse } from "next/og";
import { BRAND, SITE_URL } from "@/lib/brand";
import { coverDataUrl } from "@/lib/og/image";
import { createPublicClient } from "@/lib/supabase/public";
import { ITEM_COLUMNS, TYPE_LABELS, type Item } from "@/lib/types";

export const alt = BRAND.full;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
// Bei Änderungen am Eintrag spätestens nach einer Stunde neu erzeugen
export const revalidate = 3600;

const BACKGROUND = "linear-gradient(135deg, #070a14 0%, #10183a 55%, #2a1650 100%)";

/** Vorschaubild für Social Media (WhatsApp, LinkedIn, X …) pro Eintrag. */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { data } = await createPublicClient()
    .from("items")
    .select(ITEM_COLUMNS)
    .eq("slug", slug)
    .eq("is_public", true)
    .maybeSingle();
  const item = data as unknown as Item | null;
  const cover = item ? await coverDataUrl(item, SITE_URL) : null;
  const title = item?.title ?? BRAND.full;
  const label = item ? TYPE_LABELS[item.type].singular : "Bibliothek";
  const text = item?.description || item?.prompt || BRAND.description;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: BACKGROUND, color: "white", padding: 48 }}>
        {cover && (
          <div style={{ display: "flex", width: 560, height: 534, marginRight: 48, borderRadius: 32, overflow: "hidden" }}>
            <img src={cover} alt="" width={560} height={534} style={{ objectFit: "cover", width: 560, height: 534 }} />
          </div>
        )}
        <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "space-between" }}>
          <div style={{ display: "flex", gap: 12 }}>
            <span
              style={{
                display: "flex",
                padding: "8px 20px",
                borderRadius: 999,
                border: "2px solid rgba(56,189,248,0.6)",
                color: "#7dd3fc",
                fontSize: 26,
              }}
            >
              {label}
            </span>
            {item?.ai_generated && (
              <span
                style={{
                  display: "flex",
                  padding: "8px 20px",
                  borderRadius: 999,
                  border: "2px solid rgba(167,139,250,0.6)",
                  color: "#c4b5fd",
                  fontSize: 26,
                }}
              >
                KI-generiert{item.model ? ` · ${item.model}` : ""}
              </span>
            )}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div
              style={{
                display: "flex",
                fontSize: cover ? (title.length > 40 ? 50 : 62) : title.length > 40 ? 68 : 84,
                fontWeight: 700,
                lineHeight: 1.1,
              }}
            >
              {title.length > 90 ? `${title.slice(0, 90)}…` : title}
            </div>
            <div style={{ display: "flex", fontSize: 28, color: "rgba(255,255,255,0.72)", lineHeight: 1.35 }}>
              {text.length > 140 ? `${text.slice(0, 140)}…` : text}
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 28, letterSpacing: 4 }}>
            <span style={{ display: "flex", fontWeight: 700 }}>{BRAND.primary}</span>
            <span style={{ display: "flex", color: "#a78bfa" }}>{BRAND.secondary}</span>
          </div>
        </div>
      </div>
    ),
    size,
  );
}
