"use client";

import { Bot, Volume2, VolumeX } from "lucide-react";
import { useRef, useState } from "react";
import { VideoEmbedFacade } from "@/components/hub/YouTubeFacade";
import { introVideoSource } from "@/lib/intro-video";
import { videoThumbnail, videoThumbnailHd } from "@/lib/media";
import type { Profile } from "@/lib/types";

/**
 * Intro-Video: läuft stumm in Schleife (wie ein lebendiges Titelbild), Ton per Klick.
 * „hero“ für die Startseite, „compact“ klein im Hub.
 */
export function IntroVideo({
  profile,
  variant = "hero",
  poster,
}: {
  profile: Profile | null;
  variant?: "hero" | "compact";
  poster?: string;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);
  const source = introVideoSource(profile);
  if (!source) return null;
  const compact = variant === "compact";
  const radius = compact ? "rounded-2xl" : "rounded-[20px]";

  const aiBadge = profile?.intro_video_ai && (
    <span className="pointer-events-none absolute left-3 top-3 inline-flex items-center gap-1 rounded-full border border-white/25 bg-black/45 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-md">
      <Bot className="h-3 w-3" /> KI-generiert
    </span>
  );

  if (source.kind === "embed") {
    return (
      <div className={`relative aspect-video overflow-hidden ${radius} bg-black`}>
        <VideoEmbedFacade
          embedUrl={source.src}
          title="Mein Video"
          thumb={videoThumbnailHd(profile?.intro_video_url)}
          thumbFallback={videoThumbnail(profile?.intro_video_url) ?? undefined}
        />
        {aiBadge}
      </div>
    );
  }

  function toggleSound() {
    const v = video.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
    if (!v.muted) {
      v.currentTime = 0;
      void v.play();
    }
  }

  return (
    <div className={`group relative overflow-hidden ${radius} bg-black`}>
      <video
        ref={video}
        src={source.src}
        poster={poster}
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
        className="aspect-video w-full object-cover"
        aria-label="Mein Video"
      />
      {aiBadge}
      <button
        type="button"
        onClick={toggleSound}
        className={`absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-black/50 text-white backdrop-blur-md transition hover:bg-black/70 ${
          compact ? "p-2" : "px-3 py-2 text-sm"
        }`}
        aria-label={muted ? "Ton einschalten" : "Ton ausschalten"}
      >
        {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        {!compact && (muted ? "Ton an" : "Ton aus")}
      </button>
    </div>
  );
}
