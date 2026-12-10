"use client";

/* eslint-disable @next/next/no-img-element */
import {
  Music,
  Pause,
  Play,
  Repeat,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume1,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { usePlayer } from "@/components/music/MusicPlayerProvider";

export function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function Equalizer({ playing, className = "" }: { playing: boolean; className?: string }) {
  return (
    <span className={`eq ${playing ? "is-playing" : ""} ${className}`} aria-hidden>
      <span />
      <span />
      <span />
      <span />
    </span>
  );
}

/** Schwebende Player-Leiste unten – erscheint, sobald ein Song geladen ist. */
export function MiniPlayer() {
  const player = usePlayer();
  const [lastVolume, setLastVolume] = useState(0.8);
  const { track } = player;
  if (!track) return null;

  const percent = player.duration ? (player.time / player.duration) * 100 : 0;
  const VolumeIcon = player.volume === 0 ? VolumeX : player.volume < 0.5 ? Volume1 : Volume2;

  return (
    <>
      {/* Platzhalter, damit die Leiste keine Inhalte verdeckt */}
      <div aria-hidden className="h-28 shrink-0" />
      <div className="mini-player fixed inset-x-0 bottom-0 z-40 px-2 pb-2 sm:px-4 sm:pb-4" role="region" aria-label="Musik-Player">
        <div className="glass-frame mx-auto flex max-w-4xl items-center gap-3 rounded-[22px] px-3 py-2.5 sm:gap-4 sm:px-4">
          <Link
            href={track.href}
            className="relative grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl card-text"
            title={track.title}
          >
            {track.cover ? (
              <img src={track.cover} alt="" className="h-full w-full object-cover" />
            ) : (
              <Music className="h-5 w-5 text-accent" />
            )}
          </Link>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <Equalizer playing={player.playing} className="shrink-0 text-[13px]" />
              <Link href={track.href} className="truncate text-sm font-semibold hover:text-accent">
                {track.title}
              </Link>
            </div>
            <p className={`truncate text-xs ${player.error ? "text-danger" : "text-muted"}`}>
              {player.error ?? track.subtitle ?? "Läuft im Hintergrund weiter"}
            </p>
            <div className="mt-1 hidden items-center gap-2 sm:flex">
              <span className="w-9 text-right font-mono text-[10px] tabular-nums text-muted">{formatTime(player.time)}</span>
              <input
                type="range"
                min={0}
                max={player.duration || 0}
                step={0.1}
                value={Math.min(player.time, player.duration || 0)}
                onChange={(e) => player.seek(Number(e.target.value))}
                className="range h-1"
                style={{ "--value": `${percent}%` } as React.CSSProperties}
                aria-label="Position im Song"
              />
              <span className="w-9 font-mono text-[10px] tabular-nums text-muted">{formatTime(player.duration)}</span>
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5">
            <button type="button" onClick={player.prev} className="btn btn-glass !p-2" aria-label="Vorheriger Song">
              <SkipBack className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={player.toggle}
              className="btn btn-gradient !h-11 !w-11 !p-0"
              aria-label={player.playing ? "Pause" : "Abspielen"}
            >
              {player.playing ? <Pause className="h-5 w-5 fill-current" /> : <Play className="h-5 w-5 translate-x-[1px] fill-current" />}
            </button>
            <button type="button" onClick={player.next} className="btn btn-glass !p-2" aria-label="Nächster Song">
              <SkipForward className="h-4 w-4" />
            </button>
          </div>

          <div className="hidden items-center gap-2 lg:flex">
            <button
              type="button"
              onClick={() => {
                if (player.volume > 0) {
                  setLastVolume(player.volume);
                  player.setVolume(0);
                } else {
                  player.setVolume(lastVolume || 0.8);
                }
              }}
              className="text-muted hover:text-text"
              aria-label={player.volume === 0 ? "Ton an" : "Stumm"}
            >
              <VolumeIcon className="h-4 w-4" />
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={player.volume}
              onChange={(e) => player.setVolume(Number(e.target.value))}
              className="range h-1 !w-24"
              style={{ "--value": `${player.volume * 100}%` } as React.CSSProperties}
              aria-label="Lautstärke"
            />
          </div>

          <div className="hidden items-center gap-1 md:flex">
            <button
              type="button"
              onClick={player.toggleShuffle}
              className={`grid h-8 w-8 place-items-center rounded-full ${player.shuffle ? "text-accent" : "text-muted hover:text-text"}`}
              aria-pressed={player.shuffle}
              aria-label="Zufällige Reihenfolge"
            >
              <Shuffle className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={player.toggleRepeat}
              className={`grid h-8 w-8 place-items-center rounded-full ${player.repeat ? "text-accent" : "text-muted hover:text-text"}`}
              aria-pressed={player.repeat}
              aria-label="Wiederholen"
            >
              <Repeat className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={player.close}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted hover:bg-hover hover:text-text"
            aria-label="Player schließen"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </>
  );
}
