import type { NextRequest } from "next/server";
import { authenticate, CORS_HEADERS, json, serializeItem, siteOrigin } from "@/lib/api";
import { MEDIA_BUCKET } from "@/lib/env";
import { getCollectionBySlug, listItems } from "@/lib/items";
import { createPublicClient } from "@/lib/supabase/public";
import { isItemType, ITEM_COLUMNS, type Item } from "@/lib/types";
import { parseTags, randomSuffix, safeFileName, slugify } from "@/lib/utils";

const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

/**
 * GET /api/v1/items?type=prompt|image|video|data&tag=…&q=…&collection=…&featured=1&limit=24&offset=0
 * Ohne Schlüssel: nur öffentliche Einträge. Mit Schlüssel: auch private.
 */
export async function GET(request: NextRequest) {
  const auth = await authenticate(request);
  if (auth.kind === "error") return auth.response;

  const params = request.nextUrl.searchParams;
  const rawType = params.get("type");
  if (rawType && !isItemType(rawType)) {
    return json({ error: "type muss prompt, image, video, music oder data sein." }, { status: 400 });
  }
  const type = rawType && isItemType(rawType) ? rawType : undefined;

  const isKey = auth.kind === "key";
  const supabase = isKey ? auth.admin : createPublicClient();
  const includePrivate = isKey && params.get("include_private") !== "false";

  try {
    const collectionSlug = params.get("collection");
    let collectionId: string | undefined;
    if (collectionSlug) {
      const collection = await getCollectionBySlug(supabase, collectionSlug);
      if (!collection) return json({ error: "Sammlung nicht gefunden." }, { status: 404 });
      collectionId = collection.id;
    }
    const result = await listItems(supabase, {
      collectionId,
      type,
      tag: params.get("tag") || undefined,
      q: params.get("q") || undefined,
      featured: params.get("featured") === "1" || params.get("featured") === "true",
      limit: Number(params.get("limit")) || 24,
      offset: Number(params.get("offset")) || 0,
      publicOnly: !includePrivate,
    });
    const origin = siteOrigin(request);
    const items = await Promise.all(
      result.items.map((item) => serializeItem(item, origin, isKey ? auth.admin : undefined)),
    );
    return json(
      { items, total: result.total, limit: result.limit, offset: result.offset },
      { headers: { "Cache-Control": isKey ? "no-store" : "public, max-age=30" } },
    );
  } catch (error) {
    return json({ error: (error as Error).message }, { status: 500 });
  }
}

type CreateBody = {
  type?: string;
  title?: string;
  slug?: string;
  description?: string;
  prompt?: string;
  negative_prompt?: string;
  model?: string;
  params?: Record<string, unknown>;
  data?: unknown;
  lyrics?: string;
  /** SKILL.md bzw. README als Markdown (für Skills und Repos) */
  body_md?: string;
  /** KI-generiert? Wird auf der Website als „KI“ gekennzeichnet. */
  ai_generated?: boolean;
  tags?: string[] | string;
  external_url?: string;
  file_url?: string;
  /** Optionales Cover-/Vorschaubild als Link (https://…) */
  cover_url?: string;
  is_public?: boolean;
  is_featured?: boolean;
  parent_id?: string;
};

/** POST /api/v1/items – neuen Eintrag anlegen (API-Schlüssel mit Bereich "write"). */
export async function POST(request: NextRequest) {
  const auth = await authenticate(request);
  if (auth.kind === "error") return auth.response;
  if (auth.kind !== "key" || auth.scope !== "write") {
    return json({ error: "Dafür ist ein API-Schlüssel mit Schreibrecht nötig." }, { status: 401 });
  }

  let body: CreateBody;
  try {
    body = (await request.json()) as CreateBody;
  } catch {
    return json({ error: "Body muss gültiges JSON sein." }, { status: 400 });
  }

  if (!isItemType(body.type)) {
    return json({ error: "type muss prompt, image, video, music oder data sein." }, { status: 400 });
  }
  if (body.cover_url && !/^https:\/\//.test(body.cover_url)) {
    return json({ error: "cover_url muss mit https:// beginnen." }, { status: 400 });
  }
  const title = body.title?.trim();
  if (!title) return json({ error: "title fehlt." }, { status: 400 });

  const id = crypto.randomUUID();
  let filePath: string | null = null;
  let fileMime: string | null = null;

  // Optional: Datei von einer URL übernehmen (z. B. generiertes Bild/Video)
  if (body.file_url) {
    let url: URL;
    try {
      url = new URL(body.file_url);
    } catch {
      return json({ error: "file_url ist keine gültige URL." }, { status: 400 });
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      return json({ error: "file_url muss http(s) sein." }, { status: 400 });
    }
    const download = await fetch(url, { redirect: "follow" });
    if (!download.ok) {
      return json({ error: `Datei konnte nicht geladen werden (${download.status}).` }, { status: 400 });
    }
    const size = Number(download.headers.get("content-length") || 0);
    if (size > MAX_UPLOAD_BYTES) {
      return json({ error: "Datei ist größer als 50 MB." }, { status: 413 });
    }
    const bytes = await download.arrayBuffer();
    if (bytes.byteLength > MAX_UPLOAD_BYTES) {
      return json({ error: "Datei ist größer als 50 MB." }, { status: 413 });
    }
    fileMime = download.headers.get("content-type")?.split(";")[0] || "application/octet-stream";
    const name = safeFileName(url.pathname.split("/").pop() || "datei");
    filePath = `items/${id}/${name}`;
    const { error: uploadError } = await auth.admin.storage
      .from(MEDIA_BUCKET)
      .upload(filePath, bytes, { contentType: fileMime, upsert: false });
    if (uploadError) return json({ error: uploadError.message }, { status: 500 });
  }

  const baseSlug = body.slug ? slugify(body.slug) : slugify(title);
  const row = {
    id,
    type: body.type,
    title,
    description: body.description ?? null,
    prompt: body.prompt ?? null,
    negative_prompt: body.negative_prompt ?? null,
    model: body.model ?? null,
    params: body.params && typeof body.params === "object" ? body.params : {},
    data: body.data ?? null,
    lyrics: body.lyrics ?? null,
    body_md: typeof body.body_md === "string" ? body.body_md : null,
    ai_generated: Boolean(body.ai_generated),
    tags: Array.isArray(body.tags) ? parseTags(body.tags.join(",")) : parseTags(body.tags ?? ""),
    parent_id: typeof body.parent_id === "string" ? body.parent_id : null,
    external_url: body.external_url ?? null,
    file_path: filePath,
    file_mime: fileMime,
    thumb_path: body.cover_url ?? null,
    is_public: Boolean(body.is_public),
    is_featured: Boolean(body.is_featured),
  };

  for (let attempt = 0; attempt < 3; attempt++) {
    const slug = attempt === 0 ? baseSlug : `${baseSlug}-${randomSuffix()}`;
    const { data, error } = await auth.admin
      .from("items")
      .insert({ ...row, slug })
      .select(ITEM_COLUMNS)
      .single();
    if (!error) {
      const item = await serializeItem(data as unknown as Item, siteOrigin(request), auth.admin);
      return json({ item }, { status: 201 });
    }
    if (error.code !== "23505") return json({ error: error.message }, { status: 400 });
  }
  return json({ error: "Kein freier Slug gefunden." }, { status: 409 });
}
