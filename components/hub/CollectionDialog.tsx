"use client";

import { FolderPlus, Pencil, Share2, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Collection } from "@/lib/types";
import { randomSuffix, slugify } from "@/lib/utils";

export function CollectionDialogButton({ collection, variant = "new" }: { collection?: Collection; variant?: "new" | "edit" }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {variant === "new" ? (
        <button type="button" onClick={() => setOpen(true)} className="btn btn-gradient">
          <FolderPlus className="h-4 w-4" /> Neue Sammlung
        </button>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="btn btn-glass btn-sm">
          <Pencil className="h-3.5 w-3.5" /> Bearbeiten
        </button>
      )}
      {open && <CollectionDialog collection={collection} onClose={() => setOpen(false)} />}
    </>
  );
}

function CollectionDialog({ collection, onClose }: { collection?: Collection; onClose: () => void }) {
  const router = useRouter();
  const [name, setName] = useState(collection?.name ?? "");
  const [description, setDescription] = useState(collection?.description ?? "");
  const [isPublic, setIsPublic] = useState(collection?.is_public ?? true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) return setError("Bitte einen Namen eingeben.");
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const row = { name: name.trim(), description: description.trim() || null, is_public: isPublic };
    let result;
    if (collection) {
      result = await supabase.from("collections").update(row).eq("id", collection.id);
    } else {
      const base = slugify(name);
      result = await supabase.from("collections").insert({ ...row, slug: base });
      if (result.error?.code === "23505") {
        result = await supabase.from("collections").insert({ ...row, slug: `${base}-${randomSuffix()}` });
      }
    }
    setBusy(false);
    if (result.error) return setError(result.error.message);
    router.refresh();
    onClose();
  }

  async function remove() {
    if (!collection) return;
    if (!confirm(`Sammlung „${collection.name}“ löschen? Die Einträge selbst bleiben erhalten.`)) return;
    setBusy(true);
    const { error: deleteError } = await createClient().from("collections").delete().eq("id", collection.id);
    setBusy(false);
    if (deleteError) return setError(deleteError.message);
    router.push("/sammlungen");
    router.refresh();
    onClose();
  }

  return (
    <div
      className="hub-dialog fixed inset-0 z-50 grid place-items-center bg-black/55 p-4 backdrop-blur-sm"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <form onSubmit={save} className="glass-frame relative flex w-full max-w-md flex-col gap-4 rounded-[24px] p-6">
        <button type="button" onClick={onClose} className="absolute right-4 top-4 text-muted hover:text-text" aria-label="Schließen">
          <X className="h-5 w-5" />
        </button>
        <h2 className="text-xl font-bold">{collection ? "Sammlung bearbeiten" : "Neue Sammlung"}</h2>
        <label className="flex flex-col gap-1.5 text-sm text-muted">
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} autoFocus className="input text-text" placeholder="z. B. Kampagne 2026" />
        </label>
        <label className="flex flex-col gap-1.5 text-sm text-muted">
          Beschreibung
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} className="input text-text" />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />
          Sammlung öffentlich zeigen (enthält nur öffentliche Einträge)
        </label>
        {error && <p className="text-sm text-danger">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={busy} className="btn btn-gradient flex-1">
            Speichern
          </button>
          {collection && (
            <button type="button" disabled={busy} onClick={remove} className="btn btn-danger">
              <Trash2 className="h-4 w-4" /> Löschen
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

export function ShareButton({ path, label = "Teilen" }: { path: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        const url = `${window.location.origin}${path}`;
        if (navigator.share) {
          try {
            await navigator.share({ url });
            return;
          } catch {
            /* abgebrochen – dann kopieren */
          }
        }
        await navigator.clipboard.writeText(url);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
      className="btn btn-glass btn-sm"
    >
      <Share2 className="h-3.5 w-3.5" /> {done ? "Link kopiert" : label}
    </button>
  );
}
