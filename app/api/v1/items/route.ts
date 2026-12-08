import { after, type NextRequest } from "next/server";
import { aiAvailable, embedQuery, embeddingText, toVector } from "@/lib/ai";
import { ApiError, authenticate, CORS_HEADERS, json, rpc, serializeItem, siteOrigin } from "@/lib/api";
import { MEDIA_BUCKET } from "@/lib/env";
import { getCollectionBySlug, listItems } from "@/lib/items";
import { createAdminClient } from "@/lib/supabase/admin";
import { createPublicClient } from "@/lib/supabase/public";
import { isItemType, ITEM_TYPES, type Item } from "@/lib/types";
import { parseTags, safeFileName, slugify } from "@/lib/utils";

const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;
const TYPE_ERROR = `type muss eines davon sein: ${ITEM_TYPES.join(", ")}.`;

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

function errorResponse(error: unknown) {
  const status = error instanceof ApiError ? error.status : 500;
  return json({ error: (error as Error).message }, { status });
}

/**
 * GET /api/v1/items?type=…&tag=…&q=…&collection=…&featured=1&limit=24&offset=0
 * Ohne Schlüssel: nur öffentliche Einträge. Mit Schlüssel: auch private (include_private=false schaltet das ab).
 */
export async function GET(request: NextRequest) {
  const auth = await authenticate(request);
  if (auth.kind === "error") return auth.response;

  const params = request.nextUrl.searchParams;
  const rawType = params.get("type");
  if (rawType && !isItemType(rawType)) return json({ error: TYPE_ERROR }, { status: 400 });
  const type = rawType && isItemType(rawType) ? rawType : undefined;
  const limit = Number(params.get("limit")) || 24;
  const offset = Number(params.get("offset")) || 0;
  const featured = params.get("featured") === "1" || params.get("featured") === "true";
  const origin = siteOrigin(request);

  try {
    if (auth.kind === "key" && params.get("include_private") !== "false") {
      const result = await rpc<{ items: Item[]; total: number } | null>("api_items", {
        p_key: auth.token,
        p_type: type ?? null,
        p_tag: params.get("tag") || null,
        p_q: params.get("q") || null,
        p_collection: params.get("collection") || null,
        p_featured: featured,
        p_limit: limit,
        p_offset: offset,
      });
      const admin = createAdminClient() ?? undefined;
      const items = await Promise.all((result?.items ?? []).map((item) => serializeItem(item, origin, admin)));
      return json(
        { items, total: result?.total ?? 0, limit: Math.min(Math.max(limit, 1), 100), offset: Math.max(offset, 0) },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    const supabase = createPublicClient();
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
      featured,
      limit,
      offset,
      publicOnly: true,
    });
    const items = await Promise.all(result.items.map((item) => serializeItem(item, origin)));
    return json(
      { items, total: result.total, limit: result.limit, offset: result.offset },
      { headers: { "Cache-Control": auth.kind === "key" ? "no-store" : "public, max-age=30" } },
    );
  } catch (error) {
    return errorResponse(error);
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
  /** Alternative zu parent_id: Slug des Original-Eintrags (für Varianten) */
  parent_slug?: string;
};

const IMAGE_EXT = /\.(png|jpe?g|webp|gif|avif)$/i;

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

  if (!isItemType(body.type)) return json({ error: TYPE_ERROR }, { status: 400 });
  if (body.cover_url && !/^https:\/\//.test(body.cover_url)) {
    return json({ error: "cover_url muss mit https:// beginnen." }, { status: 400 });
  }
  const title = body.title?.trim();
  if (!title) return json({ error: "title fehlt." }, { status: 400 });

  const id = crypto.randomUUID();
  let filePath: string | null = null;
  let fileMime: string | null = null;
  let coverUrl = body.cover_url ?? null;
  let externalUrl = body.external_url ?? null;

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
    const admin = createAdminClient();
    if (admin) {
      // Mit Secret Key: Datei in den eigenen Speicher übernehmen
      const download = await fetch(url, { redirect: "follow" });
      if (!download.ok) {
        return json({ error: `Datei konnte nicht geladen werden (${download.status}).` }, { status: 400 });
      }
      const bytes = await download.arrayBuffer();
      if (bytes.byteLength > MAX_UPLOAD_BYTES) return json({ error: "Datei ist größer als 50 MB." }, { status: 413 });
      fileMime = download.headers.get("content-type")?.split(";")[0] || "application/octet-stream";
      filePath = `items/${id}/${safeFileName(url.pathname.split("/").pop() || "datei")}`;
      const { error: uploadError } = await admin.storage
        .from(MEDIA_BUCKET)
        .upload(filePath, bytes, { contentType: fileMime, upsert: false });
      if (uploadError) return json({ error: uploadError.message }, { status: 500 });
    } else {
      // Ohne Secret Key: Datei bleibt beim Anbieter und wird verlinkt (Bilder als Vorschau)
      if (!coverUrl && url.protocol === "https:" && IMAGE_EXT.test(url.pathname)) coverUrl = url.toString();
      externalUrl = externalUrl ?? url.toString();
    }
  }

  try {
    const created = await rpc<Item>("api_create_item", {
      p_key: auth.token,
      p_item: {
        id,
        type: body.type,
        title,
        slug: slugify(body.slug || title),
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
        parent_slug: typeof body.parent_slug === "string" ? body.parent_slug : null,
        external_url: externalUrl,
        file_path: filePath,
        file_mime: fileMime,
        thumb_path: coverUrl,
        is_public: Boolean(body.is_public),
        is_featured: Boolean(body.is_featured),
      },
    });

    // Embedding für die Suche nach Bedeutung im Hintergrund berechnen
    if (aiAvailable()) {
      const token = auth.token;
      after(async () => {
        try {
          const embedding = await embedQuery(embeddingText(created));
          await rpc("api_set_embedding", { p_key: token, p_id: created.id, p_embedding: toVector(embedding) });
        } catch {
          // Kein Abbruch – lässt sich später unter „Einstellungen“ nachberechnen
        }
      });
    }

    const item = await serializeItem(created, siteOrigin(request), createAdminClient() ?? undefined);
    return json({ item }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
