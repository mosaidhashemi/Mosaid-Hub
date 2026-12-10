"use client";

import { Plus, Upload } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { NewPostModal, type NewPostInitial } from "@/components/hub/NewPostModal";
import { dragHasContent, isEmptyPayload, readTransfer, type TransferPayload } from "@/lib/transfer";
import type { Collection } from "@/lib/types";

/** Ereignis, mit dem z. B. die Handy-Leiste „Neuer Beitrag“ öffnet */
export const NEW_POST_EVENT = "hub:new-post";

/** Bild von einer fremden Seite über den Server holen (umgeht CORS); null, wenn das nicht geht. */
async function fetchRemoteFile(url: string): Promise<File | null> {
  try {
    const response = await fetch(`/api/fetch-media?url=${encodeURIComponent(url)}`);
    if (!response.ok) return null;
    const blob = await response.blob();
    const name = decodeURIComponent(response.headers.get("X-File-Name") ?? "bild");
    return new File([blob], name, { type: blob.type });
  } catch {
    return null;
  }
}

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

/**
 * „Neuer Beitrag“-Knopf + Ablegen überall im Hub:
 * Dateien, Bilder aus anderen Tabs, Links und Text ins Fenster ziehen oder mit Strg/⌘+V einfügen.
 */
export function NewPostLauncher({ collections }: { collections: Collection[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const [initial, setInitial] = useState<NewPostInitial | null>(null);
  const [hint, setHint] = useState(false);
  const [busy, setBusy] = useState(false);
  const openRef = useRef(false);
  useEffect(() => {
    openRef.current = initial !== null;
  }, [initial]);

  useEffect(() => {
    let internalDrag = false;
    let depth = 0;

    async function open(payload: TransferPayload) {
      if (isEmptyPayload(payload)) return;
      // In „Wissen & Links“ landen Links in der Link-Bibliothek
      if (pathname.startsWith("/links") && payload.url && !payload.files.length && !payload.imageUrl) {
        router.push(`/links?url=${encodeURIComponent(payload.url)}`);
        return;
      }
      let files = payload.files;
      let note: string | undefined;
      if (!files.length && payload.imageUrl) {
        setBusy(true);
        const file = await fetchRemoteFile(payload.imageUrl);
        setBusy(false);
        if (file) files = [file];
        else note = "Das Bild ließ sich nicht direkt übernehmen – der Link wurde eingetragen. Tipp: Bild erst speichern, dann hierher ziehen.";
      }
      const pageUrl = payload.url && payload.url !== payload.imageUrl ? payload.url : null;
      setInitial({
        files,
        prompt: payload.text ?? undefined,
        url: (files.length ? pageUrl : (pageUrl ?? payload.imageUrl)) ?? undefined,
        note,
      });
    }

    const onDragStart = () => {
      internalDrag = true;
    };
    const onDragEnd = () => {
      internalDrag = false;
    };
    const onDragEnter = (event: DragEvent) => {
      if (internalDrag || openRef.current || !dragHasContent(event.dataTransfer)) return;
      depth += 1;
      setHint(true);
    };
    const onDragLeave = () => {
      depth = Math.max(0, depth - 1);
      if (depth === 0) setHint(false);
    };
    const onDragOver = (event: DragEvent) => {
      if (internalDrag || !dragHasContent(event.dataTransfer)) return;
      // Ohne preventDefault öffnet der Browser die Datei im Tab
      event.preventDefault();
    };
    const onDrop = (event: DragEvent) => {
      depth = 0;
      setHint(false);
      if (internalDrag) return;
      const target = event.target as HTMLElement | null;
      // Eigene Ablageflächen (Formulare, Importer, geöffnetes Fenster) haben Vorrang
      if (event.defaultPrevented || target?.closest?.('input[type="file"]') || openRef.current) {
        if (!event.defaultPrevented && openRef.current) event.preventDefault();
        return;
      }
      if (!dragHasContent(event.dataTransfer)) return;
      event.preventDefault();
      void open(readTransfer(event.dataTransfer));
    };
    const onPaste = (event: ClipboardEvent) => {
      if (openRef.current || isTypingTarget(event.target)) return;
      const payload = readTransfer(event.clipboardData);
      if (isEmptyPayload(payload)) return;
      event.preventDefault();
      void open(payload);
    };

    const onNewPost = () => setInitial({});

    window.addEventListener(NEW_POST_EVENT, onNewPost);
    window.addEventListener("dragstart", onDragStart);
    window.addEventListener("dragend", onDragEnd);
    window.addEventListener("dragenter", onDragEnter);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("drop", onDrop);
    window.addEventListener("paste", onPaste);
    return () => {
      window.removeEventListener(NEW_POST_EVENT, onNewPost);
      window.removeEventListener("dragstart", onDragStart);
      window.removeEventListener("dragend", onDragEnd);
      window.removeEventListener("dragenter", onDragEnter);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("drop", onDrop);
      window.removeEventListener("paste", onPaste);
    };
  }, [pathname, router]);

  return (
    <>
      <button
        type="button"
        onClick={() => setInitial({})}
        // Auf dem Handy sitzt „+“ in der Leiste unten
        className="btn btn-gradient hidden lg:inline-flex"
        title="Neuer Beitrag – oder einfach Dateien, Bilder und Links ins Fenster ziehen bzw. mit ⌘/Strg+V einfügen"
      >
        <Plus className="h-4 w-4" strokeWidth={2.5} />
        <span className="hidden sm:inline">Neuer Beitrag</span>
      </button>

      {(hint || busy) && (
        <div className="pointer-events-none fixed inset-2 z-[60] rounded-[28px] border-2 border-dashed border-cyan-300/70 bg-cyan-400/[0.04]">
          <div className="absolute bottom-8 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full border border-cyan-300/50 bg-surface/95 px-5 py-2.5 text-sm font-medium shadow-xl backdrop-blur">
            <Upload className="h-4 w-4 text-accent" />
            {busy ? "Bild wird übernommen …" : "Loslassen, um im Hub zu speichern"}
          </div>
        </div>
      )}

      {initial && <NewPostModal collections={collections} initial={initial} onClose={() => setInitial(null)} />}
    </>
  );
}
