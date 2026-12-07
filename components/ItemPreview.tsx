/* eslint-disable @next/next/no-img-element */
import { isImageMime, isVideoMime, itemFileUrl, itemThumbUrl, videoThumbnail } from "@/lib/media";
import type { Item } from "@/lib/types";

/** Kleines Vorschaubild für Karten und Listen. */
export function ItemPreview({ item, className = "" }: { item: Item; className?: string }) {
  const file = itemFileUrl(item);
  const thumb = itemThumbUrl(item) ?? videoThumbnail(item.external_url);

  if (item.type === "image" && file && isImageMime(item.file_mime)) {
    return (
      <img src={file} alt={item.title} loading="lazy" className={`h-full w-full object-cover ${className}`} />
    );
  }
  if (thumb) {
    return (
      <div className={`relative h-full w-full ${className}`}>
        <img src={thumb} alt={item.title} loading="lazy" className="h-full w-full object-cover" />
        {item.type === "video" && (
          <span className="absolute inset-0 grid place-items-center">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-black/60 text-lg text-white">▶</span>
          </span>
        )}
      </div>
    );
  }
  if (item.type === "video" && file && isVideoMime(item.file_mime)) {
    return (
      <video
        src={`${file}#t=0.5`}
        muted
        playsInline
        preload="metadata"
        className={`h-full w-full object-cover ${className}`}
      />
    );
  }
  return (
    <div className={`flex h-full w-full items-start overflow-hidden bg-surface-2 p-4 ${className}`}>
      <p className="line-clamp-6 font-mono text-xs leading-relaxed text-muted">
        {item.prompt || item.description || (item.data ? JSON.stringify(item.data).slice(0, 400) : item.title)}
      </p>
    </div>
  );
}
