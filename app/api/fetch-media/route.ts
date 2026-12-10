import type { NextRequest } from "next/server";
import { publicHttpUrl } from "@/lib/net";
import { getSessionInfo } from "@/lib/supabase/server";

export const maxDuration = 20;

/** Vercel liefert Antworten bis ca. 4,5 MB aus – größere Dateien bitte herunterladen und hochladen. */
const MAX_BYTES = 4_300_000;
const ALLOWED = /^(image|video|audio)\//;

/**
 * Holt ein Bild/Video/Audio von einer fremden Seite, damit es per Drag & Drop
 * aus einem anderen Tab im Hub gespeichert werden kann (nur Admin). GET /api/fetch-media?url=…
 */
export async function GET(request: NextRequest) {
  const { isAdmin } = await getSessionInfo();
  if (!isAdmin) return Response.json({ error: "Nur für den Admin." }, { status: 403 });

  const target = publicHttpUrl(request.nextUrl.searchParams.get("url"));
  if (!target) return Response.json({ error: "Ungültige Adresse." }, { status: 400 });

  let response: Response;
  try {
    response = await fetch(target, {
      redirect: "follow",
      signal: AbortSignal.timeout(12_000),
      headers: { "User-Agent": "Mozilla/5.0 (CreativeHub)", Accept: "image/*,video/*,audio/*;q=0.9,*/*;q=0.5" },
    });
  } catch {
    return Response.json({ error: "Datei nicht erreichbar." }, { status: 502 });
  }
  if (!response.ok || !response.body) return Response.json({ error: `Datei nicht erreichbar (${response.status}).` }, { status: 502 });
  if (response.url && !publicHttpUrl(response.url)) return Response.json({ error: "Ungültige Weiterleitung." }, { status: 400 });

  const mime = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ?? "";
  if (!ALLOWED.test(mime)) return Response.json({ error: "Keine Bild-, Video- oder Audiodatei." }, { status: 415 });
  const declared = Number(response.headers.get("content-length") ?? 0);
  if (declared > MAX_BYTES) return Response.json({ error: "Datei zu groß zum Übernehmen." }, { status: 413 });

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BYTES) {
      await reader.cancel();
      return Response.json({ error: "Datei zu groß zum Übernehmen." }, { status: 413 });
    }
    chunks.push(value);
  }
  const name = decodeURIComponent(new URL(response.url || target).pathname.split("/").pop() || "datei").slice(0, 120);
  return new Response(new Blob(chunks as BlobPart[], { type: mime }), {
    headers: { "Content-Type": mime, "Cache-Control": "private, no-store", "X-File-Name": encodeURIComponent(name) },
  });
}
