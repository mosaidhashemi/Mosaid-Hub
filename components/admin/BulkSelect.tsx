"use client";

import { Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { createContext, useContext, useState } from "react";
import { deleteItems, type DeletableItem } from "@/lib/client-items";
import { createClient } from "@/lib/supabase/client";

type BulkItem = DeletableItem & { title: string };

const BulkContext = createContext<{
  selected: Set<string>;
  toggle: (id: string) => void;
} | null>(null);

/** Mehrfachauswahl für die Eintragsliste: Leiste mit „Alle auswählen“ und „Auswahl löschen“. */
export function BulkSelectProvider({ items, children }: { items: BulkItem[]; children: React.ReactNode }) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);

  // Nur IDs, die auf der aktuellen Seite noch existieren (nach Löschen/Seitenwechsel)
  const chosen = items.filter((item) => selected.has(item.id));
  const allChosen = items.length > 0 && chosen.length === items.length;

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function removeSelected() {
    const names = chosen
      .slice(0, 5)
      .map((item) => `• ${item.title}`)
      .join("\n");
    const more = chosen.length > 5 ? `\n… und ${chosen.length - 5} weitere` : "";
    const label = chosen.length === 1 ? "1 Eintrag" : `${chosen.length} Einträge`;
    if (!confirm(`${label} endgültig löschen?\n\n${names}${more}\n\nHochgeladene Dateien werden mit gelöscht.`)) return;
    setBusy(true);
    try {
      await deleteItems(createClient(), chosen);
      setSelected(new Set());
    } catch (error) {
      alert(`Löschen fehlgeschlagen: ${error instanceof Error ? error.message : String(error)}`);
    }
    setBusy(false);
    router.refresh();
  }

  return (
    <BulkContext.Provider value={{ selected, toggle }}>
      <div
        className={`sticky top-2 z-20 flex flex-wrap items-center gap-3 rounded-2xl border px-4 py-2.5 text-sm backdrop-blur-md transition ${
          chosen.length ? "border-danger/40 bg-surface/90 shadow-lg" : "border-line bg-surface/70"
        }`}
      >
        <label className="flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            className="h-4 w-4 accent-[var(--color-accent)]"
            checked={allChosen}
            disabled={!items.length || busy}
            onChange={() => setSelected(allChosen ? new Set() : new Set(items.map((item) => item.id)))}
          />
          Alle auf dieser Seite
        </label>
        {chosen.length > 0 ? (
          <>
            <span className="font-medium">{chosen.length} ausgewählt</span>
            <div className="ml-auto flex gap-2">
              <button
                type="button"
                onClick={() => setSelected(new Set())}
                disabled={busy}
                className="btn btn-ghost btn-sm"
              >
                <X className="h-3.5 w-3.5" /> Aufheben
              </button>
              <button type="button" onClick={removeSelected} disabled={busy} className="btn btn-danger btn-sm">
                <Trash2 className="h-3.5 w-3.5" /> {busy ? "Löscht …" : "Auswahl löschen"}
              </button>
            </div>
          </>
        ) : (
          <span className="text-muted">Mehrere Einträge auswählen, um sie gemeinsam zu löschen.</span>
        )}
      </div>
      {children}
    </BulkContext.Provider>
  );
}

export function BulkCheckbox({ id, title }: { id: string; title: string }) {
  const context = useContext(BulkContext);
  if (!context) return null;
  return (
    <input
      type="checkbox"
      aria-label={`„${title}“ auswählen`}
      className="h-4 w-4 shrink-0 cursor-pointer accent-[var(--color-accent)] sm:self-center"
      checked={context.selected.has(id)}
      onChange={() => context.toggle(id)}
    />
  );
}
