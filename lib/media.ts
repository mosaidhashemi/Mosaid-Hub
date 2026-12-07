import type { Item } from "@/lib/types";

/** Relativer Link auf eine Datei eines Eintrags (wird serverseitig signiert). */
export function itemFileUrl(item: Pick<Item, "id" | "file_path" | "updated_at">): string | null {
  if (!item.file_path) return null;
  return `/api/media/${item.id}?v=${encodeURIComponent(item.updated_at)}`;
}

export function itemThumbUrl(item: Pick<Item, "id" | "thumb_path" | "updated_at">): string | null {
  if (!item.thumb_path) return null;
  return `/api/media/${item.id}?variant=thumb&v=${encodeURIComponent(item.updated_at)}`;
}

export function profileMediaUrl(field: "avatar" | "video", version: string): string {
  return `/api/media/profile/${field}?v=${encodeURIComponent(version)}`;
}

export function isImageMime(mime: string | null | undefined) {
  return Boolean(mime && mime.startsWith("image/"));
}

export function isVideoMime(mime: string | null | undefined) {
  return Boolean(mime && mime.startsWith("video/"));
}

/** Wandelt YouTube-/Vimeo-Links in Einbettungs-URLs um. */
export function videoEmbedUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  const host = parsed.hostname.replace(/^www\.|^m\./, "");

  if (host === "youtu.be") {
    const id = parsed.pathname.slice(1).split("/")[0];
    return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  }
  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const v = parsed.searchParams.get("v");
    if (v) return `https://www.youtube-nocookie.com/embed/${v}`;
    const match = parsed.pathname.match(/^\/(embed|shorts|live)\/([\w-]+)/);
    if (match) return `https://www.youtube-nocookie.com/embed/${match[2]}`;
    return null;
  }
  if (host === "vimeo.com") {
    const id = parsed.pathname.split("/").find((part) => /^\d+$/.test(part));
    return id ? `https://player.vimeo.com/video/${id}` : null;
  }
  if (host === "player.vimeo.com") return url;
  return null;
}

/** YouTube-Vorschaubild, falls vorhanden (4:3 mit Balken, immer verfügbar). */
export function videoThumbnail(url: string | null | undefined): string | null {
  const id = youtubeId(url);
  return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null;
}

/** Hochauflösendes YouTube-Vorschaubild (nicht für jedes Video vorhanden). */
export function videoThumbnailHd(url: string | null | undefined): string | null {
  const id = youtubeId(url);
  return id ? `https://i.ytimg.com/vi/${id}/maxresdefault.jpg` : null;
}

function youtubeId(url: string | null | undefined): string | null {
  const embed = videoEmbedUrl(url);
  const match = embed?.match(/youtube-nocookie\.com\/embed\/([\w-]+)/);
  return match ? match[1] : null;
}
