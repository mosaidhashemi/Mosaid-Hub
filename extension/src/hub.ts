/**
 * Verbindung der Erweiterung zum Creative Hub (Supabase direkt, gleiche Regeln wie im Hub:
 * nur der angemeldete Admin darf lesen und speichern). Nutzt dieselben Helfer wie die Website.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { domainOf, guessBookmarkKind } from "@/lib/bookmarks";
import { createItem, MAX_UPLOAD_BYTES, titleFrom, typeForFile } from "@/lib/client-items";
import { MEDIA_BUCKET, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/env";
import { toPrefixQuery } from "@/lib/items";
import { isImageMime, isUrlPath, videoThumbnail } from "@/lib/media";
import { ITEM_COLUMNS, type Item, type ItemType } from "@/lib/types";

export const SITE_URL = process.env.HUB_SITE_URL as string;
export const PAGE_SIZE = 30;

/** Sitzung im Erweiterungsspeicher – Seitenleiste und Hintergrund teilen sie sich. */
const extensionStorage = {
  getItem: async (key: string) => ((await chrome.storage.local.get(key))[key] as string | undefined) ?? null,
  setItem: async (key: string, value: string) => chrome.storage.local.set({ [key]: value }),
  removeItem: async (key: string) => chrome.storage.local.remove(key),
};

let client: SupabaseClient | null = null;

/** autoRefresh nur in der Seitenleiste; der Hintergrund erneuert beim Bedarf über getSession(). */
export function hub(autoRefresh = true): SupabaseClient {
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        storage: extensionStorage,
        storageKey: "creative-hub-auth",
        persistSession: true,
        autoRefreshToken: autoRefresh,
        detectSessionInUrl: false,
      },
    });
  }
  return client;
}

export async function currentUser() {
  const { data } = await hub().auth.getSession();
  return data.session?.user ?? null;
}

export async function checkAdmin() {
  const { data, error } = await hub().rpc("is_admin");
  return !error && data === true;
}

export function entryUrl(slug: string) {
  return `${SITE_URL}/eintrag/${slug}`;
}

// ---------- Lesen ----------

export type Bookmark = {
  id: string;
  url: string;
  title: string;
  description: string | null;
  image_url: string | null;
  favicon_url: string | null;
};

export async function searchItems(q: string, type: ItemType | null, offset = 0) {
  let request = hub()
    .from("items")
    .select(ITEM_COLUMNS)
    .order("created_at", { ascending: false })
    .range(offset, offset + PAGE_SIZE - 1);
  if (type) request = request.eq("type", type);
  const tsQuery = q.trim() ? toPrefixQuery(q) : null;
  if (tsQuery) request = request.textSearch("search", tsQuery, { config: "simple" });
  const { data, error } = await request;
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as Item[];
}

export async function searchBookmarks(q: string, offset = 0) {
  let request = hub()
    .from("bookmarks")
    .select("id,url,title,description,image_url,favicon_url")
    .order("is_favorite", { ascending: false })
    .order("created_at", { ascending: false })
    .range(offset, offset + PAGE_SIZE - 1);
  const clean = q.replace(/[,()%*\\]/g, " ").trim();
  if (clean) request = request.or(`title.ilike.%${clean}%,url.ilike.%${clean}%,description.ilike.%${clean}%`);
  const { data, error } = await request;
  if (error) throw new Error(error.message);
  return (data ?? []) as Bookmark[];
}

export async function listCollections() {
  const { data } = await hub().from("collections").select("id,name").order("name");
  return (data ?? []) as { id: string; name: string }[];
}

export type Preview = { thumb: string | null; image: string | null };

/** Vorschaubilder (signierte Links für private Dateien) für eine Liste von Einträgen. */
export async function previewsFor(items: Item[]): Promise<Map<string, Preview>> {
  const toSign = new Set<string>();
  for (const item of items) {
    if (item.thumb_path && !isUrlPath(item.thumb_path)) toSign.add(item.thumb_path);
    if (item.file_path && !isUrlPath(item.file_path) && isImageMime(item.file_mime)) toSign.add(item.file_path);
  }
  const signed = new Map<string, string>();
  if (toSign.size) {
    const { data } = await hub().storage.from(MEDIA_BUCKET).createSignedUrls([...toSign], 60 * 60);
    for (const entry of data ?? []) if (entry.path && entry.signedUrl) signed.set(entry.path, entry.signedUrl);
  }
  const resolve = (path: string | null) => {
    if (!path) return null;
    if (/^https?:\/\//.test(path)) return path;
    if (path.startsWith("/")) return `${SITE_URL}${path}`;
    return signed.get(path) ?? null;
  };
  const result = new Map<string, Preview>();
  for (const item of items) {
    const image = isImageMime(item.file_mime) ? resolve(item.file_path) : null;
    const thumb = resolve(item.thumb_path) ?? image ?? videoThumbnail(item.external_url);
    result.set(item.id, { thumb, image });
  }
  return result;
}

// ---------- Speichern ----------

export type SaveOptions = {
  title?: string;
  prompt?: string;
  model?: string;
  pageUrl?: string | null;
  collectionId?: string | null;
  isPublic?: boolean;
};

export type SaveResult = { kind: "item" | "bookmark"; title: string; url: string; duplicate?: boolean };

function common(options: SaveOptions) {
  return {
    model: options.model,
    ai_generated: Boolean(options.model?.trim()),
    is_public: Boolean(options.isPublic),
    collectionIds: options.collectionId ? [options.collectionId] : [],
  };
}

export async function saveFile(file: File, options: SaveOptions = {}): Promise<SaveResult> {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(`„${file.name}“ ist größer als 50 MB. Lange Videos bitte bei YouTube hochladen und den Link speichern.`);
  }
  const stem = file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
  const title = options.title?.trim() || stem || "Neue Datei";
  const { slug } = await createItem(hub(), {
    ...common(options),
    type: typeForFile(file),
    title,
    prompt: options.prompt,
    external_url: options.pageUrl ?? undefined,
    file,
  });
  return { kind: "item", title, url: entryUrl(slug) };
}

export async function savePrompt(text: string, options: SaveOptions = {}): Promise<SaveResult> {
  const title = options.title?.trim() || titleFrom(text, "Neuer Prompt");
  const { slug } = await createItem(hub(), {
    ...common(options),
    type: "prompt",
    title,
    prompt: text,
    external_url: options.pageUrl ?? undefined,
  });
  return { kind: "item", title, url: entryUrl(slug) };
}

const VIDEO_LINK = /(youtube\.com|youtu\.be|vimeo\.com)/i;
const MUSIC_LINK = /(spotify\.com|soundcloud\.com|music\.apple\.com|suno\.com)/i;

export function isMediaLink(url: string) {
  return VIDEO_LINK.test(url) || MUSIC_LINK.test(url);
}

/** YouTube/Vimeo/Spotify … als Eintrag in der Bibliothek. */
export async function saveMediaLink(url: string, options: SaveOptions & { thumb?: string | null } = {}): Promise<SaveResult> {
  const type: ItemType = MUSIC_LINK.test(url) && !VIDEO_LINK.test(url) ? "music" : "video";
  const title = options.title?.trim() || domainOf(url);
  const { slug } = await createItem(hub(), {
    ...common(options),
    type,
    title,
    prompt: options.prompt,
    external_url: url,
    thumb_url: type === "music" && options.thumb?.startsWith("https://") ? options.thumb : null,
  });
  return { kind: "item", title, url: entryUrl(slug) };
}

export type PageMeta = { title: string; description: string | null; image: string | null; favicon: string | null };

/** In „Wissen & Links“ speichern (doppelte Links werden erkannt). */
export async function saveBookmark(url: string, meta: Partial<PageMeta> = {}): Promise<SaveResult> {
  const supabase = hub();
  const { data: existing } = await supabase.from("bookmarks").select("id,title").eq("url", url).maybeSingle();
  if (existing) return { kind: "bookmark", title: existing.title as string, url: `${SITE_URL}/links`, duplicate: true };
  const title = (meta.title?.trim() || domainOf(url)).slice(0, 200);
  const { error } = await supabase.from("bookmarks").insert({
    kind: guessBookmarkKind(url, title),
    url,
    title,
    description: meta.description?.slice(0, 500) || null,
    image_url: meta.image?.startsWith("https://") ? meta.image : null,
    favicon_url: meta.favicon?.startsWith("https://") ? meta.favicon : null,
  });
  if (error) throw new Error(error.message);
  return { kind: "bookmark", title, url: `${SITE_URL}/links` };
}

// ---------- Inhalte aus dem Netz ----------

const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
  "image/svg+xml": "svg",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "audio/mpeg": "mp3",
};

/** Lädt eine Datei (z. B. ein Bild von einer Webseite) – die Erweiterung darf das ohne CORS-Sperre. */
export async function fileFromUrl(url: string, fallbackName = "bild"): Promise<File> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Datei nicht ladbar (${response.status}).`);
  const blob = await response.blob();
  if (blob.size > MAX_UPLOAD_BYTES) throw new Error("Datei ist größer als 50 MB.");
  let name = fallbackName;
  try {
    const last = decodeURIComponent(new URL(url).pathname.split("/").pop() ?? "");
    if (/\.[a-z0-9]{2,5}$/i.test(last)) name = last;
  } catch {
    // data:-Adressen haben keinen Namen
  }
  if (!/\.[a-z0-9]{2,5}$/i.test(name)) name = `${name}.${EXT_BY_MIME[blob.type] ?? "bin"}`;
  return new File([blob], name.slice(-120), { type: blob.type });
}

function decodeEntities(text: string) {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

/** Titel, Beschreibung, Bild und Symbol einer Seite (wenn sie nicht offen im Tab ist). */
export async function fetchPageMeta(url: string): Promise<PageMeta> {
  const fallback: PageMeta = { title: domainOf(url), description: null, image: null, favicon: null };
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!response.ok || !(response.headers.get("content-type") ?? "").includes("html")) return fallback;
    const html = (await response.text()).slice(0, 600_000);
    const meta = (key: string) => {
      const a = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]*content=["']([^"']*)["']`, "i"));
      const b = html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${key}["']`, "i"));
      return decodeEntities(a?.[1] ?? b?.[1] ?? "") || null;
    };
    const abs = (value: string | null) => {
      if (!value) return null;
      try {
        return new URL(value, response.url || url).toString();
      } catch {
        return null;
      }
    };
    const icon = html.match(/<link[^>]+rel=["'][^"']*icon[^"']*["'][^>]*href=["']([^"']+)["']/i)?.[1] ?? "/favicon.ico";
    return {
      title: meta("og:title") ?? decodeEntities(html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? "") ?? fallback.title,
      description: meta("og:description") ?? meta("description"),
      image: abs(meta("og:image") ?? meta("twitter:image")),
      favicon: abs(icon),
    };
  } catch {
    return fallback;
  }
}

/** Liest Titel/Beschreibung/Bild direkt aus dem offenen Tab (funktioniert auch bei eingeloggten Seiten). */
export async function tabPageMeta(tabId: number, url: string): Promise<PageMeta> {
  try {
    const [result] = await chrome.scripting.executeScript({
      target: { tabId },
      func: () => {
        const meta = (key: string) =>
          document.querySelector<HTMLMetaElement>(`meta[property="${key}"],meta[name="${key}"]`)?.content?.trim() || null;
        const icon = document.querySelector<HTMLLinkElement>('link[rel~="icon"]')?.href ?? `${location.origin}/favicon.ico`;
        return {
          title: meta("og:title") ?? document.title,
          description: meta("og:description") ?? meta("description"),
          image: meta("og:image") ?? meta("twitter:image"),
          favicon: icon,
        };
      },
    });
    const meta = result?.result as PageMeta | undefined;
    if (meta?.title) {
      if (meta.image) meta.image = new URL(meta.image, url).toString();
      return meta;
    }
  } catch {
    // Geschützte Seiten (Einstellungen, Web Store) – dann aus dem Netz lesen
  }
  return fetchPageMeta(url);
}
