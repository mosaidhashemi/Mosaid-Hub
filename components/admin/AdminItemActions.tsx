"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MEDIA_BUCKET } from "@/lib/env";
import { isUrlPath } from "@/lib/media";
import { createClient } from "@/lib/supabase/client";
import type { Item } from "@/lib/types";

export function AdminItemActions({ item }: { item: Item }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function update(patch: Partial<Pick<Item, "is_public" | "is_featured">>) {
    setBusy(true);
    const { error } = await createClient().from("items").update(patch).eq("id", item.id);
    setBusy(false);
    if (error) alert(`Fehler: ${error.message}`);
    router.refresh();
  }

  async function remove() {
    if (!confirm(`„${item.title}“ wirklich löschen? Das kann nicht rückgängig gemacht werden.`)) return;
    setBusy(true);
    const supabase = createClient();
    const { error } = await supabase.from("items").delete().eq("id", item.id);
    if (error) {
      setBusy(false);
      alert(`Fehler: ${error.message}`);
      return;
    }
    // Nur Dateien im Speicher löschen – keine Links auf Website-Dateien (z. B. /musik/…)
    const paths = [item.file_path, item.thumb_path].filter((p): p is string => Boolean(p) && !isUrlPath(p));
    if (paths.length) await supabase.storage.from(MEDIA_BUCKET).remove(paths);
    router.refresh();
  }

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
      <button
        type="button"
        disabled={busy}
        onClick={() => update({ is_public: !item.is_public })}
        className="btn btn-ghost !px-3 !py-1.5 text-xs"
      >
        {item.is_public ? "Privat machen" : "Veröffentlichen"}
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => update({ is_featured: !item.is_featured })}
        className="btn btn-ghost !px-3 !py-1.5 text-xs"
        title="Auf der Startseite hervorheben"
      >
        {item.is_featured ? "★" : "☆"}
      </button>
      {item.is_public && (
        <Link href={`/eintrag/${item.slug}`} target="_blank" className="btn btn-ghost !px-3 !py-1.5 text-xs">
          Ansehen ↗
        </Link>
      )}
      <Link href={`/admin/${item.id}`} className="btn btn-ghost !px-3 !py-1.5 text-xs">
        Bearbeiten
      </Link>
      <button type="button" disabled={busy} onClick={remove} className="btn btn-danger !px-3 !py-1.5 text-xs">
        Löschen
      </button>
    </div>
  );
}
