import { MEDIA_BUCKET } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

/** Profilbild bzw. eigenes Video ausliefern. */
export async function GET(_request: Request, { params }: { params: Promise<{ field: string }> }) {
  const { field } = await params;
  if (field !== "avatar" && field !== "video") return new Response("Nicht gefunden", { status: 404 });

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profile")
    .select("avatar_path, intro_video_path")
    .eq("id", 1)
    .maybeSingle();

  const path = field === "avatar" ? profile?.avatar_path : profile?.intro_video_path;
  if (!path) return new Response("Nicht gefunden", { status: 404 });

  const { data, error } = await supabase.storage.from(MEDIA_BUCKET).createSignedUrl(path, 3600);
  if (error || !data) return new Response("Nicht gefunden", { status: 404 });

  return new Response(null, {
    status: 302,
    headers: {
      Location: data.signedUrl,
      "Cache-Control": "public, max-age=1800",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
