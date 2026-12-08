"use client";

/* eslint-disable @next/next/no-img-element */
import { Music, Play } from "lucide-react";
import { useState } from "react";
import type { AudioEmbed } from "@/lib/media";

/**
 * Spotify/SoundCloud-Player erst nach Klick laden (schneller, datenschutzfreundlicher).
 * Diese Player laufen nur auf der Seite selbst, nicht im Hintergrund-Player.
 */
export function AudioEmbedFacade({ embed, title, cover }: { embed: AudioEmbed; title: string; cover: string | null }) {
  const [active, setActive] = useState(false);

  return (
    <div className="glass rounded-[24px] p-2">
      <div className="grid gap-4 p-3 sm:grid-cols-[160px_minmax(0,1fr)] sm:items-center">
        <div className="card-text relative grid aspect-square place-items-center overflow-hidden rounded-[18px]">
          {cover ? <img src={cover} alt={title} className="h-full w-full object-cover" /> : <Music className="h-12 w-12 text-accent" />}
        </div>
        {active ? (
          <iframe
            src={embed.src}
            title={`${title} auf ${embed.provider}`}
            className="w-full rounded-xl"
            style={{ height: embed.height }}
            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
            loading="lazy"
          />
        ) : (
          <div className="flex flex-col items-start gap-3">
            <button type="button" onClick={() => setActive(true)} className="btn btn-gradient">
              <Play className="h-4 w-4 fill-current" /> Auf {embed.provider} abspielen
            </button>
            <p className="text-xs text-muted">
              Der {embed.provider}-Player wird erst beim Klick geladen. Er spielt nur auf dieser Seite – für den
              Hintergrund-Player den Song als MP3 hochladen.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
