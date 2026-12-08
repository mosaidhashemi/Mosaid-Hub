import "server-only";
import { MEDIA_BUCKET } from "@/lib/env";
import { isImageMime, isUrlPath, videoThumbnail } from "@/lib/media";
import { createPublicClient } from "@/lib/supabase/public";
import type { Item } from "@/lib/types";

const MAX_BYTES = 6 * 1024 * 1024;
// Satori (next/og) kann PNG und JPEG sicher darstellen
const SUPPORTED = /^image\/(png|jpe?g)$/;

function toDataUrl(bytes: ArrayBuffer, type: string) {
  return `data:${type};base64,${Buffer.from(bytes).toString("base64")}`;
}

async function fromUrl(url: string) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
    const type = response.headers.get("content-type")?.split(";")[0] ?? "";
    if (!response.ok || !SUPPORTED.test(type)) return null;
    const bytes = await response.arrayBuffer();
    return bytes.byteLength <= MAX_BYTES ? toDataUrl(bytes, type) : null;
  } catch {
    return null;
  }
}

async function fromStorage(path: string) {
  const { data } = await createPublicClient().storage.from(MEDIA_BUCKET).download(path);
  if (!data || !SUPPORTED.test(data.type) || data.size > MAX_BYTES) return null;
  return toDataUrl(await data.arrayBuffer(), data.type);
}

/** Cover eines öffentlichen Eintrags als data-URL für Vorschaubilder (oder null). */
export async function coverDataUrl(item: Item, siteUrl: string): Promise<string | null> {
  if (item.thumb_path) {
    const cover = isUrlPath(item.thumb_path)
      ? await fromUrl(item.thumb_path.startsWith("/") ? `${siteUrl}${item.thumb_path}` : item.thumb_path)
      : await fromStorage(item.thumb_path);
    if (cover) return cover;
  }
  if (item.file_path && isImageMime(item.file_mime) && !isUrlPath(item.file_path)) {
    const image = await fromStorage(item.file_path);
    if (image) return image;
  }
  const video = videoThumbnail(item.external_url);
  return video ? fromUrl(video) : null;
}
