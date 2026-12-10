"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { deleteItems, type DeletableItem } from "@/lib/client-items";
import { createClient } from "@/lib/supabase/client";

/** Löschen-Knopf für einen Eintrag: fragt nach, löscht Eintrag + Dateien, aktualisiert die Ansicht. */
export function DeleteItemButton({
  item,
  variant = "button",
  redirectTo,
  className,
}: {
  item: DeletableItem & { title: string };
  /** icon: nur Papierkorb (Karten), button: mit Beschriftung */
  variant?: "icon" | "button";
  /** Wohin danach – nötig, wenn die aktuelle Seite den Eintrag selbst zeigt */
  redirectTo?: string;
  className?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function remove(event: React.MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    if (
      !confirm(
        `„${item.title}“ wirklich löschen?\n\nDer Eintrag und seine hochgeladenen Dateien werden endgültig entfernt.`,
      )
    )
      return;
    setBusy(true);
    try {
      await deleteItems(createClient(), [item]);
    } catch (error) {
      setBusy(false);
      alert(`Löschen fehlgeschlagen: ${error instanceof Error ? error.message : String(error)}`);
      return;
    }
    if (redirectTo) router.replace(redirectTo);
    router.refresh();
  }

  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={remove}
        disabled={busy}
        title="Löschen"
        aria-label={`„${item.title}“ löschen`}
        className={className ?? "btn btn-glass btn-sm !px-2.5 hover:!border-danger/50 hover:!text-danger"}
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    );
  }

  return (
    <button type="button" onClick={remove} disabled={busy} className={className ?? "btn btn-danger btn-sm"}>
      <Trash2 className="h-3.5 w-3.5" /> {busy ? "Löscht …" : "Löschen"}
    </button>
  );
}
