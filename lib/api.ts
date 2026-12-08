import "server-only";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { MEDIA_BUCKET } from "@/lib/env";
import { audioEmbed, directAudioUrl, isAudioMime, isUrlPath, videoEmbedUrl } from "@/lib/media";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Item } from "@/lib/types";

export const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
  "Access-Control-Max-Age": "86400",
};

export function json(body: unknown, init: ResponseInit = {}) {
  return Response.json(body, {
    ...init,
    headers: { ...CORS_HEADERS, ...(init.headers ?? {}) },
  });
}

export function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export type ApiAuth =
  | { kind: "public" }
  | { kind: "key"; scope: "read" | "write"; admin: SupabaseClient }
  | { kind: "error"; response: Response };

/** Prüft einen optionalen API-Schlüssel aus dem Authorization-Header. */
export async function authenticate(request: Request): Promise<ApiAuth> {
  const header = request.headers.get("authorization");
  if (!header) return { kind: "public" };

  const token = header.replace(/^Bearer\s+/i, "").trim();
  if (!token) return { kind: "public" };

  const admin = createAdminClient();
  if (!admin) {
    return {
      kind: "error",
      response: json(
        { error: "API-Schlüssel sind noch nicht aktiviert (SUPABASE_SECRET_KEY fehlt)." },
        { status: 503 },
      ),
    };
  }

  const { data } = await admin
    .from("api_keys")
    .select("id, scope")
    .eq("key_hash", sha256(token))
    .maybeSingle();

  if (!data) {
    return { kind: "error", response: json({ error: "Ungültiger API-Schlüssel." }, { status: 401 }) };
  }

  await admin.from("api_keys").update({ last_used_at: new Date().toISOString() }).eq("id", data.id);
  return { kind: "key", scope: data.scope as "read" | "write", admin };
}

export function siteOrigin(request: Request) {
  return process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || new URL(request.url).origin;
}

/** Eintrag für die JSON-API aufbereiten (mit absoluten Links). */
export async function serializeItem(
  item: Item,
  origin: string,
  admin?: SupabaseClient,
) {
  let fileUrl: string | null = null;
  let thumbUrl: string | null = null;
  const version = encodeURIComponent(item.updated_at);

  const absolute = (path: string) => (path.startsWith("/") ? `${origin}${path}` : path);

  if (item.is_public || !admin) {
    if (item.file_path) fileUrl = `${origin}/api/media/${item.id}?v=${version}`;
    if (item.thumb_path) {
      thumbUrl = isUrlPath(item.thumb_path)
        ? absolute(item.thumb_path)
        : `${origin}/api/media/${item.id}?variant=thumb&v=${version}`;
    }
  } else {
    // Private Dateien: direkt signierte Links (1 Stunde gültig)
    const storage = admin.storage.from(MEDIA_BUCKET);
    if (item.file_path) {
      fileUrl = (await storage.createSignedUrl(item.file_path, 3600)).data?.signedUrl ?? null;
    }
    if (item.thumb_path) {
      thumbUrl = isUrlPath(item.thumb_path)
        ? absolute(item.thumb_path)
        : ((await storage.createSignedUrl(item.thumb_path, 3600)).data?.signedUrl ?? null);
    }
  }

  const directAudio = directAudioUrl(item.external_url);
  const audioUrl = isAudioMime(item.file_mime) ? fileUrl : directAudio ? absolute(directAudio) : null;

  return {
    id: item.id,
    type: item.type,
    title: item.title,
    slug: item.slug,
    description: item.description,
    prompt: item.prompt,
    negative_prompt: item.negative_prompt,
    model: item.model,
    params: item.params,
    data: item.data,
    lyrics: item.lyrics,
    body_md: item.body_md,
    ai_generated: item.ai_generated,
    tags: item.tags,
    is_public: item.is_public,
    is_featured: item.is_featured,
    parent_id: item.parent_id,
    file_url: fileUrl,
    file_mime: item.file_mime,
    thumb_url: thumbUrl,
    audio_url: audioUrl,
    external_url: item.external_url ? absolute(item.external_url) : null,
    video_embed_url: videoEmbedUrl(item.external_url),
    audio_embed_url: audioEmbed(item.external_url)?.src ?? null,
    page_url: item.is_public ? `${origin}/eintrag/${item.slug}` : null,
    created_at: item.created_at,
    updated_at: item.updated_at,
  };
}
