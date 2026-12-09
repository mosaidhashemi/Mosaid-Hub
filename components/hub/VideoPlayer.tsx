"use client";

import { Maximize, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { useRef, useState } from "react";

function fmt(seconds: number) {
  if (!Number.isFinite(seconds)) return "00:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/** Videoplayer im Glas-Look mit Verlaufs-Fortschrittsbalken. */
export function VideoPlayer({
  src,
  poster,
  compact = false,
  start,
}: {
  src: string;
  poster?: string;
  compact?: boolean;
  /** Startzeit in Sekunden (z. B. ein bestimmter Shot) */
  start?: number;
}) {
  const wrapper = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const toggle = () => {
    const v = video.current;
    if (!v) return;
    if (v.paused) void v.play();
    else v.pause();
  };

  const percent = duration ? (time / duration) * 100 : 0;

  return (
    <div ref={wrapper} className="group relative overflow-hidden rounded-[20px] border border-line bg-black">
      <video
        ref={video}
        src={src}
        poster={poster}
        playsInline
        preload="metadata"
        muted={muted}
        onClick={toggle}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          setDuration(e.currentTarget.duration);
          if (start && start > 0 && start < e.currentTarget.duration) e.currentTarget.currentTime = start;
        }}
        className={`w-full cursor-pointer bg-black ${compact ? "aspect-video object-cover" : "max-h-[72vh]"}`}
      />
      {!playing && (
        <button type="button" onClick={toggle} className="absolute inset-0 grid place-items-center" aria-label="Abspielen">
          <span className={`play-badge ${compact ? "h-14 w-14" : "h-20 w-20"}`}>
            <Play className={`${compact ? "h-6 w-6" : "h-9 w-9"} translate-x-[2px] fill-white`} />
          </span>
        </button>
      )}
      <div
        className={`absolute inset-x-0 bottom-0 flex items-center gap-3 bg-gradient-to-t from-black/80 to-transparent px-4 pb-3 pt-8 transition ${
          playing ? "opacity-0 group-hover:opacity-100" : "opacity-100"
        }`}
      >
        <button type="button" onClick={toggle} className="text-white" aria-label={playing ? "Pause" : "Abspielen"}>
          {playing ? <Pause className="h-5 w-5 fill-white" /> : <Play className="h-5 w-5 fill-white" />}
        </button>
        <input
          type="range"
          min={0}
          max={duration || 0}
          step={0.1}
          value={time}
          onChange={(e) => {
            const v = video.current;
            if (v) v.currentTime = Number(e.target.value);
          }}
          className="range flex-1"
          style={{ "--value": `${percent}%` } as React.CSSProperties}
          aria-label="Position"
        />
        <span className="font-mono text-xs tabular-nums text-white/85">
          {fmt(time)} / {fmt(duration)}
        </span>
        <button type="button" onClick={() => setMuted(!muted)} className="text-white/85" aria-label="Ton">
          {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </button>
        <button
          type="button"
          onClick={() => wrapper.current?.requestFullscreen?.()}
          className="text-white/85"
          aria-label="Vollbild"
        >
          <Maximize className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
