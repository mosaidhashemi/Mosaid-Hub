"use client";

import { Play } from "lucide-react";
import { useState } from "react";
import { Thumb } from "@/components/hub/Thumb";

/**
 * Lädt den Video-Player erst nach Klick: schneller und datenschutzfreundlicher
 * (vorher wird keine Verbindung zu YouTube/Vimeo-Playern aufgebaut).
 */
export function VideoEmbedFacade({
  embedUrl,
  thumb,
  thumbFallback,
  title,
}: {
  embedUrl: string;
  thumb: string | null;
  thumbFallback?: string;
  title: string;
}) {
  const [active, setActive] = useState(false);
  if (active) {
    const src = `${embedUrl}${embedUrl.includes("?") ? "&" : "?"}autoplay=1`;
    return (
      <iframe
        src={src}
        title={title}
        className="h-full w-full"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
        allowFullScreen
      />
    );
  }
  return (
    <button
      type="button"
      onClick={() => setActive(true)}
      className="group relative block h-full w-full overflow-hidden bg-[radial-gradient(90%_90%_at_20%_10%,rgb(56_189_248/0.25),transparent_60%),radial-gradient(90%_90%_at_90%_90%,rgb(167_139_250/0.3),transparent_60%)]"
      aria-label={`${title} abspielen`}
    >
      {thumb && (
        <span className="block h-full w-full overflow-hidden">
          <Thumb src={thumb} fallback={thumbFallback} alt={title} className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.02]" />
        </span>
      )}
      <span className="absolute inset-0 grid place-items-center">
        <span className="play-badge h-20 w-20 transition group-hover:scale-105">
          <Play className="h-9 w-9 translate-x-[2px] fill-white" />
        </span>
      </span>
      <span className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/50 px-3 py-1 text-[11px] text-white/80 backdrop-blur">
        Video wird beim Abspielen von YouTube/Vimeo geladen
      </span>
    </button>
  );
}
