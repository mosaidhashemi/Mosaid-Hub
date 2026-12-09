import type { Item } from "@/lib/types";

/** Relativer Link auf eine Datei eines Eintrags (wird serverseitig signiert). */
export function itemFileUrl(item: Pick<Item, "id" | "file_path" | "updated_at">): string | null {
  if (!item.file_path) return null;
  return `/api/media/${item.id}?v=${encodeURIComponent(item.updated_at)}`;
}

/** Ist der Pfad eine Adresse (https://… oder /datei auf der Website) statt einer Datei im Speicher? */
export function isUrlPath(path: string | null | undefined): path is string {
  return Boolean(path && (path.startsWith("/") || /^https?:\/\//.test(path)));
}

export function itemThumbUrl(item: Pick<Item, "id" | "thumb_path" | "updated_at">): string | null {
  if (!item.thumb_path) return null;
  if (isUrlPath(item.thumb_path)) return item.thumb_path;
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

export function isAudioMime(mime: string | null | undefined) {
  return Boolean(mime && mime.startsWith("audio/"));
}

function parseUrl(url: string | null | undefined): URL | null {
  if (!url) return null;
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

/** Direkter Link auf eine Videodatei (z. B. /video/intro.mp4 oder https://…/clip.mp4)? */
export function directVideoUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const path = url.split(/[?#]/)[0];
  if (!/\.(mp4|webm|mov|m4v)$/i.test(path)) return null;
  if (url.startsWith("/") && !url.startsWith("//")) return url;
  return /^https:\/\//.test(url) ? url : null;
}

/** Direkter Link auf eine Audiodatei (z. B. …/song.mp3 oder /musik/song.mp3 auf der Website)? */
export function directAudioUrl(url: string | null | undefined): string | null {
  if (url && url.startsWith("/") && !url.startsWith("//")) {
    return /\.(mp3|wav|m4a|aac|ogg|oga|opus|flac|weba)$/i.test(url.split("?")[0]) ? url : null;
  }
  const parsed = parseUrl(url);
  if (!parsed || !/^https?:$/.test(parsed.protocol)) return null;
  return /\.(mp3|wav|m4a|aac|ogg|oga|opus|flac|weba)$/i.test(parsed.pathname) ? parsed.toString() : null;
}

export type AudioEmbed = { provider: "Spotify" | "SoundCloud"; src: string; height: number };

/**
 * Einbettbarer Player für Musik-Links (Spotify, SoundCloud).
 * Andere Dienste (z. B. Suno, Udio) bekommen einen „Anhören auf …“-Link –
 * für den Hintergrund-Player den Song am besten als MP3 hochladen.
 */
export function audioEmbed(url: string | null | undefined): AudioEmbed | null {
  const parsed = parseUrl(url);
  if (!parsed) return null;
  const host = parsed.hostname.replace(/^www\.|^m\./, "");

  if (host === "open.spotify.com") {
    const match = parsed.pathname.match(/\/(?:intl-[a-z-]+\/)?(track|album|playlist|episode)\/([A-Za-z0-9]+)/);
    if (!match) return null;
    return {
      provider: "Spotify",
      src: `https://open.spotify.com/embed/${match[1]}/${match[2]}`,
      height: match[1] === "track" || match[1] === "episode" ? 152 : 352,
    };
  }
  if (host === "soundcloud.com" || host === "on.soundcloud.com") {
    return {
      provider: "SoundCloud",
      src: `https://w.soundcloud.com/player/?url=${encodeURIComponent(parsed.toString())}&color=%2338bdf8&visual=true`,
      height: 166,
    };
  }
  return null;
}

/** Name des Musikdienstes für den „Anhören auf …“-Link. */
export function musicServiceName(url: string | null | undefined): string | null {
  const parsed = parseUrl(url);
  if (!parsed) return null;
  const host = parsed.hostname.replace(/^www\.|^m\./, "");
  if (host.endsWith("spotify.com")) return "Spotify";
  if (host.endsWith("soundcloud.com")) return "SoundCloud";
  if (host.endsWith("suno.com") || host.endsWith("suno.ai")) return "Suno";
  if (host.endsWith("udio.com")) return "Udio";
  if (host.includes("youtube") || host === "youtu.be") return "YouTube";
  if (host.endsWith("apple.com")) return "Apple Music";
  return null;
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
