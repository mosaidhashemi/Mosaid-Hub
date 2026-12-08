"use client";

/* eslint-disable @next/next/no-img-element */
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MEDIA_BUCKET } from "@/lib/env";
import { isAudioMime, isImageMime, isUrlPath, isVideoMime, itemFileUrl, itemThumbUrl } from "@/lib/media";
import { mimeFor, setItemCollections } from "@/lib/client-items";
import { createClient } from "@/lib/supabase/client";
import { ITEM_TYPES, TYPE_LABELS, type Collection, type Item, type ItemType } from "@/lib/types";
import { parseTags, randomSuffix, safeFileName, slugify } from "@/lib/utils";

const MAX_BYTES = 50 * 1024 * 1024;

const MODEL_SUGGESTIONS = [
  "Midjourney",
  "GPT Image",
  "DALL·E",
  "Flux",
  "Stable Diffusion",
  "Ideogram",
  "Krea",
  "Kling",
  "Runway",
  "Sora",
  "Veo",
  "Seedance",
  "Suno",
  "Udio",
  "ChatGPT",
  "Claude",
  "Gemini",
];

const ACCEPT: Record<ItemType, string> = {
  prompt: "image/*,video/*",
  image: "image/*",
  video: "video/*",
  music: "audio/*,.mp3,.wav,.m4a,.flac,.ogg",
  data: "*/*",
};

function stringify(value: unknown) {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  return JSON.stringify(value, null, 2);
}

export function ItemForm({
  item,
  initialType = "prompt",
  collections = [],
  selectedCollections = [],
}: {
  item?: Item;
  initialType?: ItemType;
  collections?: Collection[];
  selectedCollections?: string[];
}) {
  const router = useRouter();
  const [collectionIds, setCollectionIds] = useState<string[]>(selectedCollections);
  const [type, setType] = useState<ItemType>(item?.type ?? initialType);
  const [title, setTitle] = useState(item?.title ?? "");
  const [slug, setSlug] = useState(item?.slug ?? "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [prompt, setPrompt] = useState(item?.prompt ?? "");
  const [negativePrompt, setNegativePrompt] = useState(item?.negative_prompt ?? "");
  const [model, setModel] = useState(item?.model ?? "");
  const [params, setParams] = useState(
    item && Object.keys(item.params ?? {}).length ? JSON.stringify(item.params, null, 2) : "",
  );
  const [data, setData] = useState(stringify(item?.data));
  const [lyrics, setLyrics] = useState(item?.lyrics ?? "");
  const [externalUrl, setExternalUrl] = useState(item?.external_url ?? "");
  const [tags, setTags] = useState(item?.tags.join(", ") ?? "");
  const [isPublic, setIsPublic] = useState(item?.is_public ?? false);
  const [isFeatured, setIsFeatured] = useState(item?.is_featured ?? false);
  const [file, setFile] = useState<File | null>(null);
  const [thumb, setThumb] = useState<File | null>(null);
  const [removeFile, setRemoveFile] = useState(false);
  const [removeThumb, setRemoveThumb] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const busy = status !== null;

  const currentFile = item && !removeFile ? itemFileUrl(item) : null;
  const currentThumb = item && !removeThumb ? itemThumbUrl(item) : null;

  async function upload(id: string, f: File, prefix: string) {
    const path = `items/${id}/${prefix}${Date.now()}-${safeFileName(f.name)}`;
    const { error: uploadError } = await createClient()
      .storage.from(MEDIA_BUCKET)
      .upload(path, f, { contentType: mimeFor(f), upsert: false });
    if (uploadError) throw new Error(`Upload fehlgeschlagen: ${uploadError.message}`);
    return path;
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    if (!title.trim()) return setError("Bitte einen Titel eingeben.");
    for (const f of [file, thumb]) {
      if (f && f.size > MAX_BYTES) {
        return setError(`„${f.name}“ ist größer als 50 MB. Lange Videos bitte bei YouTube/Vimeo hochladen und verlinken.`);
      }
    }

    let parsedParams: Record<string, unknown> = {};
    if (params.trim()) {
      try {
        const value = JSON.parse(params);
        if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error();
        parsedParams = value;
      } catch {
        return setError('Parameter müssen ein JSON-Objekt sein, z. B. {"ar": "16:9", "seed": 42}.');
      }
    }

    let parsedData: unknown = null;
    if (data.trim()) {
      try {
        parsedData = JSON.parse(data);
      } catch {
        parsedData = data;
      }
    }

    const supabase = createClient();
    const id = item?.id ?? crypto.randomUUID();
    const oldPaths: string[] = [];

    try {
      let filePath = item?.file_path ?? null;
      let fileMime = item?.file_mime ?? null;
      let thumbPath = item?.thumb_path ?? null;

      if (file) {
        setStatus("Datei wird hochgeladen …");
        if (filePath) oldPaths.push(filePath);
        filePath = await upload(id, file, "");
        fileMime = mimeFor(file);
      } else if (removeFile && filePath) {
        oldPaths.push(filePath);
        filePath = null;
        fileMime = null;
      }

      if (thumb) {
        setStatus("Vorschaubild wird hochgeladen …");
        if (thumbPath && !isUrlPath(thumbPath)) oldPaths.push(thumbPath);
        thumbPath = await upload(id, thumb, "thumb-");
      } else if (removeThumb && thumbPath) {
        if (!isUrlPath(thumbPath)) oldPaths.push(thumbPath);
        thumbPath = null;
      }

      setStatus("Wird gespeichert …");
      const row = {
        type,
        title: title.trim(),
        description: description.trim() || null,
        prompt: prompt.trim() || null,
        negative_prompt: negativePrompt.trim() || null,
        model: model.trim() || null,
        params: parsedParams,
        data: parsedData,
        lyrics: type === "music" ? lyrics.trim() || null : (item?.lyrics ?? null),
        external_url: externalUrl.trim() || null,
        tags: parseTags(tags),
        is_public: isPublic,
        is_featured: isFeatured,
        file_path: filePath,
        file_mime: fileMime,
        thumb_path: thumbPath,
      };

      const baseSlug = slugify(slug || title);
      let saved = false;
      for (let attempt = 0; attempt < 3 && !saved; attempt++) {
        const candidate = attempt === 0 ? baseSlug : `${baseSlug}-${randomSuffix()}`;
        const result = item
          ? await supabase.from("items").update({ ...row, slug: candidate }).eq("id", id)
          : await supabase.from("items").insert({ ...row, id, slug: candidate });
        if (!result.error) {
          saved = true;
        } else if (result.error.code !== "23505") {
          throw new Error(result.error.message);
        }
      }
      if (!saved) throw new Error("Dieser Slug ist schon vergeben. Bitte einen anderen wählen.");

      await setItemCollections(supabase, id, collectionIds, item ? selectedCollections : []);

      if (oldPaths.length) await supabase.storage.from(MEDIA_BUCKET).remove(oldPaths);

      router.push("/admin");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setStatus(null);
    }
  }

  const showPrompt = type !== "data";

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      <fieldset className="flex flex-wrap gap-2">
        <legend className="mb-2 text-sm text-muted">Art des Eintrags</legend>
        {ITEM_TYPES.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setType(t)}
            className={`chip ${type === t ? "chip-active" : ""}`}
          >
            {TYPE_LABELS[t].singular}
          </button>
        ))}
      </fieldset>

      <div className="grid gap-4 md:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm md:col-span-2">
          Titel *
          <input value={title} onChange={(e) => setTitle(e.target.value)} required className="input" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Adresse (Slug)
          <input
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder={slugify(title || "wird-automatisch-erstellt")}
            className="input font-mono text-xs"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Modell / Werkzeug
          <input
            value={model}
            onChange={(e) => setModel(e.target.value)}
            list="model-suggestions"
            placeholder="z. B. Midjourney, Kling, ChatGPT"
            className="input"
          />
          <datalist id="model-suggestions">
            {MODEL_SUGGESTIONS.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
        </label>
        <label className="flex flex-col gap-1 text-sm md:col-span-2">
          Beschreibung
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} className="input" />
        </label>

        {showPrompt && (
          <>
            <label className="flex flex-col gap-1 text-sm md:col-span-2">
              {type === "music" ? "Musik-Prompt (Stil, Genre, Stimmung, Instrumente)" : "Prompt"}
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                rows={type === "music" ? 3 : 6}
                placeholder={type === "music" ? "z. B. keltische Harfe, sanfte Streicher, Wald-Atmosphäre, 70 BPM" : undefined}
                className="input font-mono text-sm"
              />
            </label>
            {type === "music" ? (
              <label className="flex flex-col gap-1 text-sm md:col-span-2">
                Songtext (optional)
                <textarea
                  value={lyrics}
                  onChange={(e) => setLyrics(e.target.value)}
                  rows={8}
                  placeholder={"[Strophe 1]\n…\n\n[Refrain]\n…"}
                  className="input text-sm"
                />
              </label>
            ) : (
              <label className="flex flex-col gap-1 text-sm md:col-span-2">
                Negativ-Prompt (optional)
                <textarea
                  value={negativePrompt}
                  onChange={(e) => setNegativePrompt(e.target.value)}
                  rows={2}
                  className="input font-mono text-sm"
                />
              </label>
            )}
          </>
        )}

        {type === "data" && (
          <label className="flex flex-col gap-1 text-sm md:col-span-2">
            Daten (JSON oder freier Text)
            <textarea
              value={data}
              onChange={(e) => setData(e.target.value)}
              rows={10}
              placeholder='{"kunde": "…", "werte": [1, 2, 3]}'
              className="input font-mono text-xs"
            />
          </label>
        )}

        <label className="flex flex-col gap-1 text-sm md:col-span-2">
          Parameter als JSON (optional)
          <textarea
            value={params}
            onChange={(e) => setParams(e.target.value)}
            rows={3}
            placeholder='{"ar": "16:9", "stylize": 250, "seed": 42}'
            className="input font-mono text-xs"
          />
        </label>
      </div>

      <div className="glass grid gap-4 rounded-2xl p-4 md:grid-cols-2">
        <div className="flex flex-col gap-2 text-sm">
          <span>
            {type === "image"
              ? "Bild"
              : type === "video"
                ? "Video"
                : type === "music"
                  ? "Audiodatei (MP3, WAV, M4A …)"
                  : type === "data"
                    ? "Datei (z. B. PDF, CSV)"
                    : "Ergebnis (Bild/Video, optional)"}{" "}
            <span className="text-muted">max. 50 MB</span>
          </span>
          {currentFile && !file && (
            <div className="flex items-center gap-3">
              {isImageMime(item?.file_mime) ? (
                <img src={currentFile} alt="" className="h-16 w-24 rounded-lg object-cover" />
              ) : isVideoMime(item?.file_mime) ? (
                <video src={currentFile} className="h-16 w-24 rounded-lg object-cover" muted />
              ) : isAudioMime(item?.file_mime) ? (
                <audio src={currentFile} controls preload="none" className="h-10 max-w-[16rem]" />
              ) : (
                <a href={currentFile} target="_blank" className="text-accent hover:underline">
                  Aktuelle Datei
                </a>
              )}
              <label className="flex items-center gap-1 text-xs text-muted">
                <input type="checkbox" checked={removeFile} onChange={(e) => setRemoveFile(e.target.checked)} />
                entfernen
              </label>
            </div>
          )}
          <input
            type="file"
            accept={ACCEPT[type]}
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-surface-2 file:px-3 file:py-1.5 file:text-text"
          />
        </div>

        {(type === "video" || type === "data" || type === "music") && (
          <div className="flex flex-col gap-2 text-sm">
            <span>
              {type === "music" ? "Cover" : "Vorschaubild"} <span className="text-muted">(optional)</span>
            </span>
            {currentThumb && !thumb && (
              <div className="flex items-center gap-3">
                <img src={currentThumb} alt="" className="h-16 w-24 rounded-lg object-cover" />
                <label className="flex items-center gap-1 text-xs text-muted">
                  <input type="checkbox" checked={removeThumb} onChange={(e) => setRemoveThumb(e.target.checked)} />
                  entfernen
                </label>
              </div>
            )}
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setThumb(e.target.files?.[0] ?? null)}
              className="text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-surface-2 file:px-3 file:py-1.5 file:text-text"
            />
          </div>
        )}

        <label className="flex flex-col gap-1 text-sm md:col-span-2">
          {type === "music" ? "Link (Spotify, SoundCloud, Suno, YouTube oder direkte MP3)" : "Link (YouTube, Vimeo oder Quelle)"}
          <input
            type="text"
            inputMode="url"
            value={externalUrl}
            onChange={(e) => setExternalUrl(e.target.value)}
            placeholder={type === "music" ? "https://open.spotify.com/track/…" : "https://www.youtube.com/watch?v=…"}
            className="input"
          />
        </label>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          Tags (mit Komma getrennt)
          <input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="marketing, portrait, produkt" className="input" />
        </label>
        <div className="flex flex-col justify-end gap-2 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />
            Öffentlich sichtbar (Website, Einbettung, API)
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} />
            Favorit (Stern{type === "music" ? " – spielt bei „Meine Musik“ zuerst" : ""})
          </label>
        </div>
      </div>

      {collections.length > 0 && (
        <div className="flex flex-col gap-2 text-sm">
          <span>Sammlungen</span>
          <div className="flex flex-wrap gap-2">
            {collections.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() =>
                  setCollectionIds(
                    collectionIds.includes(c.id) ? collectionIds.filter((v) => v !== c.id) : [...collectionIds, c.id],
                  )
                }
                className={`chip !px-3 !py-1 text-xs ${collectionIds.includes(c.id) ? "chip-outline-active" : ""}`}
              >
                {collectionIds.includes(c.id) ? "✓ " : "+ "}
                {c.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {error && <p className="rounded-lg border border-danger/40 p-3 text-sm text-danger">{error}</p>}

      <div className="flex gap-2">
        <button type="submit" disabled={busy} className="btn btn-primary">
          {status ?? (item ? "Änderungen speichern" : "Eintrag anlegen")}
        </button>
        <button type="button" onClick={() => router.push("/admin")} className="btn btn-ghost" disabled={busy}>
          Abbrechen
        </button>
      </div>
    </form>
  );
}
