"use client";

import { BookmarkPlus, Library, Share2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { NewPostModal, type NewPostInitial } from "@/components/hub/NewPostModal";
import type { Collection } from "@/lib/types";

const SHARE_CACHE = "hub-share";

type Shared = { title: string; text: string; url: string; files: File[] };

function firstUrl(...values: string[]) {
  for (const value of values) {
    const match = value.match(/https?:\/\/[^\s"'<>]+/);
    if (match) return match[0];
  }
  return "";
}

/** Vom Service Worker zwischengespeicherte Dateien und Texte abholen (und danach löschen). */
async function readSharedFromCache(): Promise<Shared | null> {
  if (!("caches" in window)) return null;
  const cache = await caches.open(SHARE_CACHE);
  const metaResponse = await cache.match("/teilen/meta");
  if (!metaResponse) return null;
  const meta = (await metaResponse.json()) as { title: string; text: string; url: string; files: string[] };
  const files: File[] = [];
  for (const key of meta.files) {
    const response = await cache.match(key);
    if (!response) continue;
    const blob = await response.blob();
    const name = decodeURIComponent(response.headers.get("X-File-Name") ?? "datei");
    files.push(new File([blob], name, { type: blob.type }));
  }
  for (const key of await cache.keys()) await cache.delete(key);
  return { title: meta.title, text: meta.text, url: meta.url, files };
}

export function ShareReceiver({ collections }: { collections: Collection[] }) {
  const router = useRouter();
  const params = useSearchParams();
  const [shared, setShared] = useState<Shared | null>(null);
  const [initial, setInitial] = useState<NewPostInitial | null>(null);
  const [state, setState] = useState<"loading" | "choose" | "empty">("loading");

  useEffect(() => {
    let active = true;
    const fromParams: Shared = {
      title: params.get("title") ?? "",
      text: params.get("text") ?? "",
      url: params.get("url") ?? "",
      files: [],
    };
    const load = params.get("geteilt") ? readSharedFromCache() : Promise.resolve(null);
    load
      .catch(() => null)
      .then((cached) => {
        if (!active) return;
        const data = cached ?? fromParams;
        const url = firstUrl(data.url, data.text);
        // Text ohne den Link (Android hängt Links oft an den Text an)
        const text = data.text.replace(url, "").trim();
        const note = params.get("ohne_dateien")
          ? "Hinweis: Dateien konnten beim ersten Teilen noch nicht übernommen werden – bitte einmal erneut teilen."
          : undefined;
        if (!data.files.length && !url && !text) {
          setState("empty");
          return;
        }
        const next: NewPostInitial = { files: data.files, prompt: text || undefined, url: url || undefined, title: data.title || undefined, note };
        // Nur ein Link (evtl. mit kurzem Titel/Kommentar) → fragen, wohin; sonst direkt das Speichern-Fenster öffnen
        const shortNote = Boolean(url && text && text.length <= 160 && !text.includes("\n"));
        if (!data.files.length && url && (!text || shortNote)) {
          setShared({ ...data, url, text, title: data.title || (shortNote ? text : "") });
          setState("choose");
        } else setInitial(next);
      });
    return () => {
      active = false;
    };
  }, [params]);

  if (initial) {
    return (
      <NewPostModal
        collections={collections}
        initial={initial}
        onClose={() => {
          setInitial(null);
          router.replace("/");
        }}
      />
    );
  }

  return (
    <div className="mx-auto flex max-w-lg flex-col items-center gap-5 py-16 text-center">
      <Share2 className="h-10 w-10 text-accent" />
      {state === "loading" && <p className="text-muted">Geteilte Inhalte werden übernommen …</p>}
      {state === "empty" && (
        <>
          <h1 className="text-2xl font-bold">Nichts zum Speichern gefunden</h1>
          <p className="text-muted">Teile ein Foto, Video, einen Text oder Link über „Teilen → Creative Hub“.</p>
        </>
      )}
      {state === "choose" && shared && (
        <>
          <h1 className="text-2xl font-bold">Wohin speichern?</h1>
          <p className="max-w-full truncate text-sm text-muted">{shared.title || shared.url}</p>
          <div className="grid w-full gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => router.replace(`/links?url=${encodeURIComponent(shared.url)}`)}
              className="btn btn-gradient justify-center !py-3"
            >
              <BookmarkPlus className="h-4 w-4" /> Wissen & Links
            </button>
            <button
              type="button"
              onClick={() => setInitial({ url: shared.url, title: shared.title || undefined })}
              className="btn btn-glass justify-center !py-3"
            >
              <Library className="h-4 w-4" /> Bibliothek (Video, Song …)
            </button>
          </div>
        </>
      )}
    </div>
  );
}
