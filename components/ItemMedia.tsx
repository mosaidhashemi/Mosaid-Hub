/* eslint-disable @next/next/no-img-element */
import { isImageMime, isVideoMime, itemFileUrl, itemThumbUrl, videoEmbedUrl } from "@/lib/media";
import type { Item } from "@/lib/types";

/** Großes Medium auf der Detailseite. */
export function ItemMedia({ item }: { item: Item }) {
  const file = itemFileUrl(item);
  const embed = videoEmbedUrl(item.external_url);

  if (file && isImageMime(item.file_mime)) {
    return (
      <a href={file} target="_blank" rel="noopener" className="block overflow-hidden rounded-2xl border border-line bg-surface">
        <img src={file} alt={item.title} className="mx-auto max-h-[75vh] w-auto object-contain" />
      </a>
    );
  }
  if (file && isVideoMime(item.file_mime)) {
    return (
      <video
        src={file}
        poster={itemThumbUrl(item) ?? undefined}
        controls
        playsInline
        preload="metadata"
        className="max-h-[75vh] w-full rounded-2xl border border-line bg-black"
      />
    );
  }
  if (embed) {
    return (
      <div className="aspect-video overflow-hidden rounded-2xl border border-line bg-black">
        <iframe
          src={embed}
          title={item.title}
          className="h-full w-full"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
        />
      </div>
    );
  }
  return null;
}
