/* eslint-disable @next/next/no-img-element */
import { Music, Play } from "lucide-react";
import { RepoPreview, SkillPreview } from "@/components/CodePreview";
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
  if (item.type === "repo") return <RepoPreview item={item} big={big} />;
  if (item.type === "skill") return <SkillPreview item={item} big={big} />;
  if (item.type === "music") {
    // Song ohne Cover: Verlauf mit Noten-Symbol und stilisierter Wellenform
    // Mitte bleibt frei für die Abspiel-Taste
    return (
      <div className={`card-text relative h-full w-full overflow-hidden ${className}`}>
        <Music
          className={`absolute -right-4 -top-2 ${big ? "h-56 w-56" : "h-32 w-32"} text-accent opacity-[0.12]`}
          strokeWidth={1.4}
          aria-hidden
        />
        <span className="absolute inset-x-5 bottom-4 flex h-1/4 items-end justify-between gap-[3px] opacity-60" aria-hidden>
          {[40, 70, 55, 90, 65, 35, 80, 50, 95, 60, 30, 75, 45, 85, 55, 70, 40, 90, 60, 35, 75, 50, 85, 45].map((h, i) => (
            <span
              key={i}
              className="w-[3px] rounded-full bg-gradient-to-t from-cyan-400 to-violet-400"
              style={{ height: `${h}%` }}
            />
          ))}
        </span>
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
      className={`card-text relative flex h-full w-full flex-col overflow-hidden ${big ? "p-10" : "px-5 pb-5 pt-12"} ${className}`}
    >
      <span className={`pointer-events-none absolute font-serif leading-none text-accent/15 ${big ? "right-8 top-2 text-[160px]" : "right-4 top-1 text-7xl"}`}>
        “
      </span>
      <p
        className={`relative whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-text/90 ${
          item.type === "data" ? "font-mono" : ""
        } ${big ? "line-clamp-[9] text-xl leading-relaxed" : "line-clamp-5 text-[13px] leading-relaxed"}`}
      >
        {text}
      </p>
      <span className="card-text-fade pointer-events-none absolute inset-x-0 bottom-0 h-10" />
    </div>
  );
}
