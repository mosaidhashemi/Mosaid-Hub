"use client";

import { Pause, Play } from "lucide-react";
import { usePlayer } from "@/components/music/MusicPlayerProvider";
import type { Track } from "@/lib/music";

/**
 * Abspiel-Taste für einen Song. `tracks` ist die Warteschlange (z. B. alle Songs der Ansicht),
 * `index` der Song dieser Taste.
 */
export function PlayButton({
  tracks,
  index,
  variant = "overlay",
  className = "",
}: {
  tracks: Track[];
  index: number;
  variant?: "overlay" | "pill" | "hero";
  className?: string;
}) {
  const player = usePlayer();
  const own = tracks[index];
  if (!own) return null;
  const isCurrent = player.track?.id === own.id;
  const showPause = isCurrent && player.playing;
  const label = showPause ? `${own.title} pausieren` : `${own.title} abspielen`;

  function onClick(event: React.MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    if (isCurrent) player.toggle();
    else player.playQueue(tracks, index);
  }

  const Icon = showPause ? Pause : Play;

  if (variant === "pill") {
    return (
      <button type="button" onClick={onClick} className={`btn btn-gradient btn-sm ${className}`} aria-label={label}>
        <Icon className="h-3.5 w-3.5 fill-current" />
        {showPause ? "Pause" : "Abspielen"}
      </button>
    );
  }

  const size = variant === "hero" ? "!h-20 !w-20" : "!h-14 !w-14";
  const iconSize = variant === "hero" ? "h-9 w-9" : "h-6 w-6";
  // Verlaufs-Taste: gut sichtbar auf Covern und auf hellem wie dunklem Hintergrund
  return (
    <button
      type="button"
      onClick={onClick}
      className={`btn btn-gradient !p-0 ${size} shadow-[0_10px_30px_-6px_rgb(0_0_0/0.45)] transition hover:scale-105 ${
        isCurrent ? "ring-4 ring-white/40" : ""
      } ${className}`}
      aria-label={label}
    >
      <Icon className={`${iconSize} fill-current ${showPause ? "" : "translate-x-[2px]"}`} />
    </button>
  );
}
