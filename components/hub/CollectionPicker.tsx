"use client";

import { FolderPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { setItemCollections } from "@/lib/client-items";
import { createClient } from "@/lib/supabase/client";
import type { Collection } from "@/lib/types";

/** Eintrag Sammlungen zuordnen (Detailseite, nur Admin). */
export function CollectionPicker({
  itemId,
  collections,
  selected,
}: {
  itemId: string;
  collections: Collection[];
  selected: string[];
}) {
  const router = useRouter();
  const [value, setValue] = useState(selected);
  const [busy, setBusy] = useState(false);

  async function toggle(id: string) {
    const next = value.includes(id) ? value.filter((v) => v !== id) : [...value, id];
    setBusy(true);
    try {
      await setItemCollections(createClient(), itemId, next, value);
      setValue(next);
      router.refresh();
    } catch (err) {
      alert((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (collections.length === 0) {
    return (
      <p className="flex items-center gap-2 text-xs text-muted">
        <FolderPlus className="h-4 w-4" /> Lege unter „Sammlungen“ eine Sammlung an, um Einträge zu ordnen.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <span className="flex items-center gap-2 text-sm text-muted">
        <FolderPlus className="h-4 w-4" /> Sammlungen
      </span>
      <div className="flex flex-wrap gap-1.5">
        {collections.map((c) => (
          <button
            key={c.id}
            type="button"
            disabled={busy}
            onClick={() => toggle(c.id)}
            className={`chip !px-3 !py-1 text-xs ${value.includes(c.id) ? "chip-outline-active" : ""}`}
          >
            {value.includes(c.id) ? "✓ " : "+ "}
            {c.name}
          </button>
        ))}
      </div>
    </div>
  );
}
