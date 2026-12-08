"use client";

import { Music } from "lucide-react";
import { useState } from "react";
import { Equalizer } from "@/components/music/MiniPlayer";
import { usePlayer } from "@/components/music/MusicPlayerProvider";
import { toTracks } from "@/lib/music";
import { createClient } from "@/lib/supabase/client";
import { ITEM_COLUMNS, type Item } from "@/lib/types";

/**
 * ♪-Knopf in der oberen Leiste: spielt „Meine Musik“ (Favoriten zuerst, dann die neuesten Songs).
 * Läuft schon etwas, wird nur pausiert bzw. fortgesetzt.
 */
export function PlayMyMusicButton() {
  const player = usePlayer();
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState<string | null>(null);

  async function onClick() {
    if (player.track) {
      player.toggle();
      return;
    }
    setBusy(true);
    setHint(null);
    const { data } = await createClient()
      .from("items")
      .select(ITEM_COLUMNS)
      .eq("type", "music")
      .order("is_featured", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(100);
    setBusy(false);
    const tracks = toTracks((data ?? []) as unknown as Item[]);
    if (!tracks.length) {
      setHint("Noch keine Songs");
      window.setTimeout(() => setHint(null), 2500);
      return;
    }
    player.playQueue(tracks, 0);
  }

  const active = Boolean(player.track && player.playing);
  return (
    <div className="relative">
      <button
        type="button"
        onClick={onClick}
        disabled={busy}
        className={`btn btn-glass !p-2.5 ${active ? "glow-cyan" : ""}`}
        title={player.track ? (player.playing ? "Musik pausieren" : "Musik fortsetzen") : "Meine Musik abspielen"}
        aria-label={player.track ? (player.playing ? "Musik pausieren" : "Musik fortsetzen") : "Meine Musik abspielen"}
      >
        {active ? <Equalizer playing className="text-base" /> : <Music className="h-4 w-4" />}
      </button>
      {hint && (
        <span className="glass absolute right-0 top-12 z-50 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs text-muted">
          {hint}
        </span>
      )}
    </div>
  );
}
