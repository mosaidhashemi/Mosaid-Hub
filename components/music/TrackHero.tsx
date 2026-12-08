"use client";

/* eslint-disable @next/next/no-img-element */
import { Music } from "lucide-react";
import { Equalizer, formatTime } from "@/components/music/MiniPlayer";
import { usePlayer } from "@/components/music/MusicPlayerProvider";
import { PlayButton } from "@/components/music/PlayButton";
import type { Track } from "@/lib/music";

/** Großer Song-Bereich auf der Detailseite – steuert den globalen Player. */
export function TrackHero({ tracks, index, title }: { tracks: Track[]; index: number; title: string }) {
  const player = usePlayer();
  const track = tracks[index];
  const isCurrent = Boolean(track && player.track?.id === track.id);
  const time = isCurrent ? player.time : 0;
  const duration = isCurrent ? player.duration : 0;
  const percent = duration ? (time / duration) * 100 : 0;

  return (
    <div className="glass rounded-[24px] p-2">
      <div className="grid gap-5 rounded-[18px] p-4 sm:grid-cols-[220px_minmax(0,1fr)] sm:items-center sm:p-5">
        <div className="relative aspect-square overflow-hidden rounded-[18px] card-text shadow-2xl">
          {track?.cover ? (
            <img src={track.cover} alt={title} className="h-full w-full object-cover" />
          ) : (
            <div className="grid h-full place-items-center">
              <Music className="h-16 w-16 text-accent opacity-80" />
            </div>
          )}
          {track && (
            <span className="absolute inset-0 grid place-items-center">
              <PlayButton tracks={tracks} index={index} variant="hero" />
            </span>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex items-center gap-3">
            <Equalizer playing={isCurrent && player.playing} className="text-2xl" />
            <p className="text-sm text-muted">
              {track
                ? isCurrent
                  ? player.playing
                    ? "Läuft – du kannst weiterstöbern, die Musik spielt im Hintergrund weiter."
                    : "Pausiert"
                  : "Zum Abspielen auf ▶ tippen. Der Song läuft beim Weiterstöbern im Hintergrund weiter."
                : "Für diesen Song ist keine Audiodatei hinterlegt."}
            </p>
          </div>
          {track && (
            <div className="flex items-center gap-3">
              <span className="w-10 text-right font-mono text-xs tabular-nums text-muted">{formatTime(time)}</span>
              <input
                type="range"
                min={0}
                max={duration || 0}
                step={0.1}
                value={Math.min(time, duration || 0)}
                disabled={!isCurrent}
                onChange={(e) => player.seek(Number(e.target.value))}
                className="range"
                style={{ "--value": `${percent}%` } as React.CSSProperties}
                aria-label="Position im Song"
              />
              <span className="w-10 font-mono text-xs tabular-nums text-muted">{formatTime(duration)}</span>
            </div>
          )}
          {isCurrent && player.error && <p className="text-sm text-danger">{player.error}</p>}
        </div>
      </div>
    </div>
  );
}
