import type { NextRequest } from "next/server";
import { getSessionInfo } from "@/lib/supabase/server";

export const maxDuration = 15;

const MAX_BYTES = 600_000;

/** Keine Anfragen an interne Adressen (Schutz vor Missbrauch des Servers). */
function isBlockedHost(hostname: string) {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) return true;
  if (/^(127\.|10\.|0\.|169\.254\.|192\.168\.)/.test(host)) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return true;
  if (host === "::1" || /^f[cd][0-9a-f]{2}:/.test(host) || host.startsWith("fe80:")) return true;
  return false;
}

function decode(text: string) {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/\s+/g, " ")
    .trim();
}

function meta(html: string, keys: string[]) {
  for (const key of keys) {
    const patterns = [
      new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]*content=["']([^"']*)["']`, "i"),
      new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${key}["']`, "i"),
    ];
    for (const pattern of patterns) {
      const match = html.match(pattern);
      if (match?.[1]?.trim()) return decode(match[1]);
    }
  }
  return null;
}

function absolute(value: string | null, base: URL) {
  if (!value) return null;
  try {
    const url = new URL(value, base);
    return /^https?:$/.test(url.protocol) ? url.toString() : null;
  } catch {
    return null;
  }
}

/** Titel, Beschreibung, Bild und Symbol einer Seite auslesen (nur Admin). GET /api/link-preview?url=… */
export async function GET(request: NextRequest) {
  const { isAdmin } = await getSessionInfo();
  if (!isAdmin) return Response.json({ error: "Nur für den Admin." }, { status: 403 });

  let target: URL;
  try {
    target = new URL(request.nextUrl.searchParams.get("url") ?? "");
  } catch {
    return Response.json({ error: "Ungültiger Link." }, { status: 400 });
  }
  if (!/^https?:$/.test(target.protocol) || isBlockedHost(target.hostname)) {
    return Response.json({ error: "Dieser Link kann nicht gelesen werden." }, { status: 400 });
  }

  try {
    const response = await fetch(target, {
      redirect: "follow",
      signal: AbortSignal.timeout(8000),
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; CreativeHubLinkPreview/1.0)",
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "de,en;q=0.8",
      },
    });
    const finalUrl = new URL(response.url || target.toString());
    if (isBlockedHost(finalUrl.hostname)) return Response.json({ error: "Weiterleitung nicht erlaubt." }, { status: 400 });
    const type = response.headers.get("content-type") ?? "";
    if (!response.ok || !type.includes("html")) {
      return Response.json({ title: null, description: null, image: null, favicon: absolute("/favicon.ico", finalUrl), siteName: null });
    }

    // Nur den Anfang der Seite lesen – dort stehen Titel und Meta-Angaben
    const reader = response.body?.getReader();
    let html = "";
    let received = 0;
    if (reader) {
      const decoder = new TextDecoder();
      while (received < MAX_BYTES) {
        const { done, value } = await reader.read();
        if (done) break;
        received += value.byteLength;
        html += decoder.decode(value, { stream: true });
        if (/<\/head>/i.test(html)) break;
      }
      await reader.cancel().catch(() => {});
    }

    const titleTag = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
    const iconHref =
      html.match(/<link[^>]+rel=["'][^"']*(?:apple-touch-icon|icon)[^"']*["'][^>]*href=["']([^"']+)["']/i)?.[1] ??
      html.match(/<link[^>]+href=["']([^"']+)["'][^>]*rel=["'][^"']*icon[^"']*["']/i)?.[1] ??
      "/favicon.ico";
    const image = absolute(meta(html, ["og:image", "og:image:url", "twitter:image", "twitter:image:src"]), finalUrl);

    return Response.json(
      {
        title: meta(html, ["og:title", "twitter:title"]) ?? (titleTag ? decode(titleTag) : null),
        description: meta(html, ["og:description", "description", "twitter:description"]),
        image: image?.startsWith("https://") ? image : null,
        favicon: absolute(iconHref, finalUrl),
        siteName: meta(html, ["og:site_name", "application-name"]),
      },
      { headers: { "Cache-Control": "private, max-age=600" } },
    );
  } catch {
    return Response.json({ error: "Die Seite antwortet nicht." }, { status: 502 });
  }
}
