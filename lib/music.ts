import { directAudioUrl, isAudioMime, isImageMime, itemFileUrl, itemThumbUrl } from "@/lib/media";
import type { Item } from "@/lib/types";

/** Ein Song für den Musik-Player (nur serialisierbare Werte). */
export type Track = {
  id: string;
  title: string;
  src: string;
  cover: string | null;
  href: string;
  subtitle: string | null;
};

/** Macht aus einem Eintrag einen abspielbaren Song – oder null, wenn es keine Audioquelle gibt. */
export function toTrack(item: Item): Track | null {
  const src =
    item.file_path && isAudioMime(item.file_mime) ? itemFileUrl(item) : directAudioUrl(item.external_url);
  if (!src) return null;
  const cover = itemThumbUrl(item) ?? (item.file_path && isImageMime(item.file_mime) ? itemFileUrl(item) : null);
  return {
    id: item.id,
    title: item.title,
    src,
    cover,
    href: `/eintrag/${item.slug}`,
    subtitle: item.model ?? (item.tags[0] ? `#${item.tags[0]}` : null),
  };
}

/** Alle abspielbaren Songs einer Liste (für die Warteschlange). */
export function toTracks(items: Item[]): Track[] {
  return items.map(toTrack).filter((t): t is Track => t !== null);
}
