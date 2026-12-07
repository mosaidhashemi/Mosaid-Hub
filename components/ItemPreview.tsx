/* eslint-disable @next/next/no-img-element */
import { Play } from "lucide-react";
import { Thumb } from "@/components/hub/Thumb";
import { isImageMime, isVideoMime, itemFileUrl, itemThumbUrl, videoThumbnail, videoThumbnailHd } from "@/lib/media";
import type { Item } from "@/lib/types";

function PlayOverlay({ big = false }: { big?: boolean }) {
  return (
    <span className="pointer-events-none absolute inset-0 grid place-items-center">
      <span className={`play-badge ${big ? "h-16 w-16" : "h-12 w-12"}`}>
        <Play className={`${big ? "h-7 w-7" : "h-5 w-5"} translate-x-[1px] fill-white`} />
      </span>
    </span>
  );
}

/** Vorschaubild für Karten und Listen. */
export function ItemPreview({ item, className = "", big = false }: { item: Item; className?: string; big?: boolean }) {
  const file = itemFileUrl(item);
  const ownThumb = itemThumbUrl(item);
  const thumb = ownThumb ?? videoThumbnailHd(item.external_url);
  const thumbFallback = ownThumb ? undefined : (videoThumbnail(item.external_url) ?? undefined);
  const isVideo = item.type === "video" || isVideoMime(item.file_mime) || Boolean(videoThumbnail(item.external_url));

  if (file && isImageMime(item.file_mime)) {
    return <img src={file} alt={item.title} loading="lazy" className={`h-full w-full object-cover ${className}`} />;
  }
  if (thumb) {
    return (
      <div className={`relative h-full w-full ${className}`}>
        <span className="block h-full w-full overflow-hidden">
          <Thumb src={thumb} fallback={thumbFallback} alt={item.title} className="h-full w-full object-cover" />
        </span>
        {isVideo && <PlayOverlay big={big} />}
      </div>
    );
  }
  if (file && isVideoMime(item.file_mime)) {
    return (
      <div className={`relative h-full w-full ${className}`}>
        <video src={`${file}#t=0.5`} muted playsInline preload="metadata" className="h-full w-full object-cover" />
        <PlayOverlay big={big} />
      </div>
    );
  }
  const text =
    item.type === "data" && item.data
      ? typeof item.data === "string"
        ? item.data
        : JSON.stringify(item.data, null, 1)
      : item.prompt || item.description || item.title;
  return (
    <div
      className={`relative flex h-full w-full flex-col overflow-hidden bg-[radial-gradient(110%_90%_at_0%_0%,rgb(56_189_248/0.28),transparent_55%),radial-gradient(110%_100%_at_100%_100%,rgb(167_139_250/0.36),transparent_55%),linear-gradient(160deg,#0e1730,#151030)] ${big ? "p-10" : "px-5 pb-5 pt-12"} ${className}`}
    >
      <span className={`pointer-events-none absolute font-serif leading-none text-cyan-200/15 ${big ? "right-8 top-2 text-[160px]" : "right-4 top-1 text-7xl"}`}>
        “
      </span>
      <p
        className={`relative whitespace-pre-wrap break-words text-text/90 ${
          item.type === "data" ? "font-mono" : ""
        } ${big ? "line-clamp-[9] text-xl leading-relaxed" : "line-clamp-5 text-[13px] leading-relaxed"}`}
      >
        {text}
      </p>
      <span className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[#120f2a]/80 to-transparent" />
    </div>
  );
}
