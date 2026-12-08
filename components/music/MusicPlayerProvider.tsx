"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { BRAND } from "@/lib/brand";
import type { Track } from "@/lib/music";

type PlayerApi = {
  track: Track | null;
  queue: Track[];
  playing: boolean;
  time: number;
  duration: number;
  volume: number;
  shuffle: boolean;
  repeat: boolean;
  error: string | null;
  /** Neue Warteschlange laden und ab `startIndex` abspielen (nur aus einem Klick aufrufen). */
  playQueue: (tracks: Track[], startIndex?: number) => void;
  toggle: () => void;
  next: () => void;
  prev: () => void;
  seek: (seconds: number) => void;
  setVolume: (volume: number) => void;
  toggleShuffle: () => void;
  toggleRepeat: () => void;
  close: () => void;
};

const PlayerContext = createContext<PlayerApi | null>(null);

const VOLUME_KEY = "player-volume";
const LAST_KEY = "player-last";

export function usePlayer() {
  const api = useContext(PlayerContext);
  if (!api) throw new Error("usePlayer muss innerhalb von MusicPlayerProvider verwendet werden");
  return api;
}

/**
 * Globaler Musik-Player: ein einziges <audio>-Element im Root-Layout.
 * Startet nie von selbst – nur nach einem Klick. Läuft bei Seitenwechseln weiter.
 */
export function MusicPlayerProvider({ children }: { children: React.ReactNode }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const loadedId = useRef<string | null>(null);
  const retriedId = useRef<string | null>(null);
  const pendingSeek = useRef<number | null>(null);

  const [queue, setQueue] = useState<Track[]>([]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.8);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const track = queue[index] ?? null;

  // Lautstärke und zuletzt gehörten Song wiederherstellen (ohne abzuspielen)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const storedVolume = localStorage.getItem(VOLUME_KEY);
        if (storedVolume !== null) {
          const value = Number(storedVolume);
          if (value >= 0 && value <= 1) setVolumeState(value);
        }
        const last = JSON.parse(localStorage.getItem(LAST_KEY) ?? "null") as { queue?: Track[]; index?: number } | null;
        if (last?.queue?.length) {
          setQueue(last.queue);
          setIndex(Math.min(Math.max(last.index ?? 0, 0), last.queue.length - 1));
        }
      } catch {
        /* nichts gespeichert */
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  // Warteschlange merken (max. 100 Songs)
  useEffect(() => {
    try {
      if (queue.length) localStorage.setItem(LAST_KEY, JSON.stringify({ queue: queue.slice(0, 100), index }));
    } catch {
      /* Speicher voll oder privat */
    }
  }, [queue, index]);

  const load = useCallback((next: Track, startAt = 0) => {
    const audio = audioRef.current;
    if (!audio) return;
    setError(null);
    setTime(startAt);
    setDuration(0);
    loadedId.current = next.id;
    pendingSeek.current = startAt > 0 ? startAt : null;
    audio.src = next.src;
    audio.play().catch((err: unknown) => {
      if ((err as Error)?.name !== "AbortError") setError("Abspielen wurde vom Browser blockiert – bitte erneut tippen.");
    });
  }, []);

  const playQueue = useCallback(
    (tracks: Track[], startIndex = 0) => {
      if (!tracks.length) return;
      const start = Math.min(Math.max(startIndex, 0), tracks.length - 1);
      setQueue(tracks);
      setIndex(start);
      retriedId.current = null;
      load(tracks[start]);
    },
    [load],
  );

  const toggle = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !track) return;
    if (loadedId.current !== track.id) {
      load(track, time);
      return;
    }
    if (audio.paused) {
      audio.play().catch(() => setError("Abspielen wurde vom Browser blockiert – bitte erneut tippen."));
    } else {
      audio.pause();
    }
  }, [track, time, load]);

  const goTo = useCallback(
    (nextIndex: number) => {
      const next = queue[nextIndex];
      if (!next) return;
      setIndex(nextIndex);
      retriedId.current = null;
      load(next);
    },
    [queue, load],
  );

  const next = useCallback(() => {
    if (!queue.length) return;
    if (shuffle && queue.length > 1) {
      let candidate = index;
      while (candidate === index) candidate = Math.floor(Math.random() * queue.length);
      goTo(candidate);
      return;
    }
    if (index + 1 < queue.length) goTo(index + 1);
    else if (repeat) goTo(0);
    else audioRef.current?.pause();
  }, [queue.length, shuffle, index, repeat, goTo]);

  const prev = useCallback(() => {
    const audio = audioRef.current;
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      return;
    }
    if (index > 0) goTo(index - 1);
    else if (repeat && queue.length) goTo(queue.length - 1);
    else if (audio) audio.currentTime = 0;
  }, [index, repeat, queue.length, goTo]);

  const seek = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = seconds;
    setTime(seconds);
  }, []);

  const setVolume = useCallback((value: number) => {
    setVolumeState(value);
    try {
      localStorage.setItem(VOLUME_KEY, String(value));
    } catch {
      /* egal */
    }
  }, []);

  const close = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    }
    loadedId.current = null;
    setQueue([]);
    setIndex(0);
    setPlaying(false);
    setTime(0);
    setDuration(0);
    setError(null);
    try {
      localStorage.removeItem(LAST_KEY);
    } catch {
      /* egal */
    }
  }, []);

  // Medientasten von Handy/PC und Sperrbildschirm
  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    if (!track) {
      navigator.mediaSession.metadata = null;
      return;
    }
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title,
      artist: track.subtitle ?? BRAND.full,
      album: BRAND.full,
      artwork: track.cover ? [{ src: new URL(track.cover, window.location.href).href, sizes: "512x512" }] : [],
    });
  }, [track]);

  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    const session = navigator.mediaSession;
    const handlers: [MediaSessionAction, MediaSessionActionHandler][] = [
      ["play", () => toggle()],
      ["pause", () => toggle()],
      ["nexttrack", () => next()],
      ["previoustrack", () => prev()],
      ["seekto", (details) => details.seekTime !== undefined && seek(details.seekTime)],
    ];
    for (const [action, handler] of handlers) {
      try {
        session.setActionHandler(action, handler);
      } catch {
        /* nicht unterstützt */
      }
    }
    return () => {
      for (const [action] of handlers) {
        try {
          session.setActionHandler(action, null);
        } catch {
          /* nicht unterstützt */
        }
      }
    };
  }, [toggle, next, prev, seek]);

  function handleError() {
    const audio = audioRef.current;
    if (!audio || !track || !audio.getAttribute("src")) return;
    // Signierte Links laufen nach einer Stunde ab: einmal neu laden und an derselben Stelle weitermachen
    if (retriedId.current !== track.id && track.src.startsWith("/api/media/")) {
      retriedId.current = track.id;
      pendingSeek.current = audio.currentTime || time;
      audio.src = `${track.src}${track.src.includes("?") ? "&" : "?"}r=${Date.now()}`;
      audio.play().catch(() => undefined);
      return;
    }
    setPlaying(false);
    setError("Dieser Song kann gerade nicht abgespielt werden.");
  }

  const api = useMemo<PlayerApi>(
    () => ({
      track,
      queue,
      playing,
      time,
      duration,
      volume,
      shuffle,
      repeat,
      error,
      playQueue,
      toggle,
      next,
      prev,
      seek,
      setVolume,
      toggleShuffle: () => setShuffle((v) => !v),
      toggleRepeat: () => setRepeat((v) => !v),
      close,
    }),
    [track, queue, playing, time, duration, volume, shuffle, repeat, error, playQueue, toggle, next, prev, seek, setVolume, close],
  );

  return (
    <PlayerContext.Provider value={api}>
      {children}
      <audio
        ref={audioRef}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          const audio = e.currentTarget;
          setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
          if (pendingSeek.current) {
            audio.currentTime = pendingSeek.current;
            pendingSeek.current = null;
          }
        }}
        onDurationChange={(e) => setDuration(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0)}
        onEnded={() => next()}
        onError={handleError}
        className="hidden"
      />
    </PlayerContext.Provider>
  );
}
