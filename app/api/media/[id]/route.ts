import type { NextRequest } from "next/server";
import { MEDIA_BUCKET } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Liefert eine Datei aus: prüft die Sichtbarkeit (RLS) und leitet auf einen signierten Link weiter. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return new Response("Nicht gefunden", { status: 404 });

  const search = request.nextUrl.searchParams;
  const variant = search.get("variant") === "thumb" ? "thumb" : "file";
  const download = search.get("download") === "1";

  const supabase = await createClient();
  const { data: item } = await supabase
    .from("items")
    .select("file_path, thumb_path, is_public")
    .eq("id", id)
    .maybeSingle();

  const path = variant === "thumb" ? item?.thumb_path : item?.file_path;
  if (!item || !path) return new Response("Nicht gefunden", { status: 404 });

  const { data, error } = await supabase.storage
    .from(MEDIA_BUCKET)
    .createSignedUrl(path, 3600, download ? { download: true } : undefined);
  if (error || !data) return new Response("Nicht gefunden", { status: 404 });

  return new Response(null, {
    status: 302,
    headers: {
      Location: data.signedUrl,
      "Cache-Control": item.is_public ? "public, max-age=1800" : "private, no-store",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
