import { strToU8, zipSync } from "fflate";
import { getItemBySlug } from "@/lib/items";
import { isUrlPath } from "@/lib/media";
import { skillFolderName, splitFrontmatter } from "@/lib/skill";
import { getSessionInfo } from "@/lib/supabase/server";

/** Lädt einen Skill als ZIP herunter: <name>/SKILL.md (bzw. die hochgeladene ZIP-Datei). */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { supabase } = await getSessionInfo();
  const item = await getItemBySlug(supabase, slug);
  if (!item || item.type !== "skill") return new Response("Nicht gefunden", { status: 404 });

  // Eine hochgeladene ZIP-Datei hat Vorrang (z. B. Skill mit Skripten und Vorlagen)
  if (item.file_path && !isUrlPath(item.file_path) && /zip/.test(item.file_mime ?? "")) {
    return Response.redirect(new URL(`/api/media/${item.id}?download=1`, _request.url), 302);
  }
  if (!item.body_md) return new Response("Dieser Skill hat noch keine SKILL.md.", { status: 404 });

  const { meta } = splitFrontmatter(item.body_md);
  const folder = skillFolderName(meta, item.slug);
  const zip = zipSync({ [`${folder}/SKILL.md`]: strToU8(item.body_md) }, { level: 6 });

  return new Response(Buffer.from(zip), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${folder}.zip"`,
      "Cache-Control": item.is_public ? "public, max-age=300" : "private, no-store",
    },
  });
}
