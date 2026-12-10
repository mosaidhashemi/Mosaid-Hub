"use client";

/* eslint-disable @next/next/no-img-element */
import { FileText, Music, Upload, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createItem, MODEL_SUGGESTIONS, titleFrom, typeForFile } from "@/lib/client-items";
import { fetchLinkInfo, type LinkInfo } from "@/lib/link-info";
import { audioEmbed, directAudioUrl, musicServiceName } from "@/lib/media";
import { createClient } from "@/lib/supabase/client";
import { useObjectUrl } from "@/lib/use-object-url";
import type { Collection } from "@/lib/types";
import { readTransfer } from "@/lib/transfer";
import { parseTags } from "@/lib/utils";

const QUICK_MODELS = ["Midjourney", "GPT Image", "Flux", "Kling", "Veo", "Suno", "ChatGPT"];

function FileThumb({ file, onRemove }: { file: File; onRemove: () => void }) {
  const url = useObjectUrl(file, file.type.startsWith("image/") || file.type.startsWith("video/"));
  return (
    <div className="relative h-20 w-28 shrink-0 overflow-hidden rounded-xl border border-line bg-sunken">
      {url && file.type.startsWith("image/") && <img src={url} alt="" className="h-full w-full object-cover" />}
      {url && file.type.startsWith("video/") && <video src={url} muted className="h-full w-full object-cover" />}
      {!url && (
        <div className="flex h-full flex-col items-center justify-center gap-1 p-2 text-center text-[10px] text-muted">
          {typeForFile(file) === "music" ? <Music className="h-5 w-5 text-accent" /> : <FileText className="h-5 w-5" />}
          <span className="line-clamp-2 break-all">{file.name}</span>
        </div>
      )}
      <button
        type="button"
        onClick={onRemove}
        className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-black/60 text-white"
        aria-label="Entfernen"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

/** Vorbelegung, z. B. nach Drag & Drop, Einfügen oder „Teilen“ */
export type NewPostInitial = { files?: File[]; prompt?: string; url?: string; title?: string; note?: string };

export function NewPostModal({
  collections,
  onClose,
  initial,
}: {
  collections: Collection[];
  onClose: () => void;
  initial?: NewPostInitial;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>(initial?.files?.slice(0, 20) ?? []);
  const [dragging, setDragging] = useState(false);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [prompt, setPrompt] = useState(initial?.prompt ?? "");
  const [model, setModel] = useState("");
  const [tags, setTags] = useState("");
  const [collectionId, setCollectionId] = useState("");
  const [externalUrl, setExternalUrl] = useState(initial?.url ?? "");
  const [linkInfo, setLinkInfo] = useState<LinkInfo | null>(null);
  const [aiGenerated, setAiGenerated] = useState(false);
  const [aiTouched, setAiTouched] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Vorbelegten Link (YouTube, Spotify …) gleich erkennen
  const initialUrl = initial?.url;
  useEffect(() => {
    if (!initialUrl) return;
    let active = true;
    fetchLinkInfo(initialUrl).then((info) => {
      if (!active || !info) return;
      setLinkInfo(info);
      if (info.title) setTitle((current) => current || info.title || "");
    });
    return () => {
      active = false;
    };
  }, [initialUrl]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !status && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, status]);

  function chooseModel(value: string) {
    setModel(value);
    if (!aiTouched) setAiGenerated(Boolean(value.trim()));
  }

  async function detectLink(url: string) {
    setLinkInfo(null);
    const info = await fetchLinkInfo(url);
    if (!info) return;
    setLinkInfo(info);
    if (!title.trim() && info.title) setTitle(info.title);
  }

  function addFiles(list: FileList | null) {
    if (!list) return;
    setFiles((prev) => [...prev, ...Array.from(list)].slice(0, 20));
  }

  async function save(isPublic: boolean) {
    setError(null);
    if (files.length === 0 && !prompt.trim() && !externalUrl.trim()) {
      return setError("Bitte eine Datei hinzufügen oder einen Prompt eingeben.");
    }
    const supabase = createClient();
    const common = {
      prompt,
      model,
      tags: parseTags(tags),
      external_url: externalUrl,
      ai_generated: aiGenerated,
      is_public: isPublic,
      collectionIds: collectionId ? [collectionId] : [],
    };
    const stemOf = (file: File) => file.name.replace(/\.[^.]+$/, "").replace(/[_]+/g, " ").trim();
    const audioFiles = files.filter((f) => typeForFile(f) === "music");
    const imageFiles = files.filter((f) => typeForFile(f) === "image");
    try {
      if (files.length === 0) {
        setStatus("Wird gespeichert …");
        const isVideoLink = /youtu|vimeo/.test(externalUrl);
        const isMusicLink = Boolean(audioEmbed(externalUrl) || directAudioUrl(externalUrl) || musicServiceName(externalUrl));
        await createItem(supabase, {
          ...common,
          type: isMusicLink && !isVideoLink ? "music" : isVideoLink ? "video" : "prompt",
          title: title || titleFrom(prompt, isMusicLink ? "Neuer Song" : "Neuer Prompt"),
          // Cover von Spotify/SoundCloud übernehmen (YouTube/Vimeo haben automatische Vorschaubilder)
          thumb_url:
            linkInfo && (linkInfo.provider === "Spotify" || linkInfo.provider === "SoundCloud") ? linkInfo.thumbnail : null,
        });
      } else if (files.length === 2 && audioFiles.length === 1 && imageFiles.length === 1) {
        // Song + Bild → ein Song mit Cover
        setStatus("Song wird hochgeladen …");
        await createItem(supabase, {
          ...common,
          type: "music",
          title: title || stemOf(audioFiles[0]),
          file: audioFiles[0],
          thumb: imageFiles[0],
        });
      } else {
        for (const [index, file] of files.entries()) {
          setStatus(`Lade hoch ${index + 1}/${files.length} …`);
          const stem = stemOf(file);
          const type = typeForFile(file);
          await createItem(supabase, {
            ...common,
            type,
            title:
              files.length === 1
                ? title || (type === "music" ? stem : titleFrom(prompt, stem))
                : `${title || (type === "music" ? stem : titleFrom(prompt, stem))}${title ? ` (${index + 1})` : ""}`,
            file,
          });
        }
      }
      router.refresh();
      onClose();
    } catch (err) {
      setError((err as Error).message);
      setStatus(null);
    }
  }

  return (
    <div
      className="hub-dialog fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/55 p-4 backdrop-blur-sm"
      onMouseDown={(e) => e.target === e.currentTarget && !status && onClose()}
    >
      <div className="glass-frame relative w-full max-w-2xl rounded-[26px] p-6 sm:p-8" role="dialog" aria-modal="true">
        <button
          type="button"
          onClick={onClose}
          disabled={Boolean(status)}
          className="absolute right-5 top-5 grid h-9 w-9 place-items-center rounded-full border border-line bg-hover text-muted hover:text-text"
          aria-label="Schließen"
        >
          <X className="h-4 w-4" />
        </button>
        <h2 className="mb-6 pr-12 text-2xl font-bold">Neuer Beitrag hinzufügen</h2>
        {initial?.note && <p className="-mt-3 mb-5 rounded-xl border border-line bg-hover p-3 text-sm text-muted">{initial.note}</p>}

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            addFiles(e.dataTransfer.files);
            if (!e.dataTransfer.files.length) {
              const dropped = readTransfer(e.dataTransfer);
              if (dropped.url && !externalUrl) {
                setExternalUrl(dropped.url);
                detectLink(dropped.url);
              }
              if (dropped.text && !prompt) setPrompt(dropped.text);
            }
          }}
          onClick={() => inputRef.current?.click()}
          className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-6 py-9 text-center transition ${
            dragging ? "border-cyan-300 bg-cyan-400/10" : "border-cyan-300/40 hover:border-violet-300/60"
          }`}
        >
          <Upload className="h-8 w-8 text-accent drop-shadow-[0_0_10px_rgb(56_189_248)]" />
          <p className="text-lg font-medium">Videos, Fotos & Musik hierher ziehen</p>
          <p className="text-sm text-muted">
            oder <span className="text-accent">Datei auswählen</span> · max. 50 MB pro Datei
          </p>
          <p className="text-xs text-muted">Tipp: Song (MP3) + Bild zusammen ablegen → das Bild wird das Cover.</p>
          <input
            ref={inputRef}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </div>

        {files.length > 0 && (
          <div className="scroll-thin mt-4 flex gap-2 overflow-x-auto pb-1">
            {files.map((file, i) => (
              <FileThumb key={`${file.name}-${i}`} file={file} onRemove={() => setFiles(files.filter((_, j) => j !== i))} />
            ))}
          </div>
        )}

        <div className="mt-6 flex flex-col gap-4">
          <label className="flex flex-col gap-1.5 text-sm text-muted">
            Dein Prompt / Beschreibung
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={4}
              placeholder="Beschreibe deine Idee oder füge deinen Prompt ein …"
              className="input font-mono text-sm text-text"
            />
          </label>

          <div className="flex flex-col gap-2">
            <span className="text-sm text-muted">Modell wählen</span>
            <div className="flex flex-wrap gap-2">
              {QUICK_MODELS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => chooseModel(model === m ? "" : m)}
                  className={`chip ${model === m ? "chip-outline-active" : ""}`}
                >
                  {m}
                </button>
              ))}
              <input
                value={QUICK_MODELS.includes(model) ? "" : model}
                onChange={(e) => chooseModel(e.target.value)}
                list="new-post-models"
                placeholder="Anderes …"
                className="input !w-36 !rounded-full !py-1.5 text-sm"
              />
              <datalist id="new-post-models">
                {MODEL_SUGGESTIONS.map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-sm text-muted">
              Titel (optional)
              <input value={title} onChange={(e) => setTitle(e.target.value)} className="input text-text" />
            </label>
            <label className="flex flex-col gap-1.5 text-sm text-muted">
              Tags
              <input
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="cyberpunk, stadt"
                className="input text-text"
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm text-muted">
              Sammlung
              <select value={collectionId} onChange={(e) => setCollectionId(e.target.value)} className="input text-text">
                <option value="">Keine</option>
                {collections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-sm text-muted">
              Link (YouTube, Vimeo, Spotify …, optional)
              <input
                type="url"
                value={externalUrl}
                onChange={(e) => {
                  setExternalUrl(e.target.value);
                  setLinkInfo(null);
                }}
                onBlur={(e) => detectLink(e.target.value)}
                placeholder="https://…"
                className="input text-text"
              />
              {linkInfo && (
                <span className="text-xs text-success">
                  Erkannt: {linkInfo.title ?? linkInfo.provider}
                  {linkInfo.author ? ` – ${linkInfo.author}` : ""}
                </span>
              )}
            </label>
          </div>

          <label className="flex items-center gap-2 text-sm text-muted">
            <input
              type="checkbox"
              checked={aiGenerated}
              onChange={(e) => {
                setAiGenerated(e.target.checked);
                setAiTouched(true);
              }}
            />
            KI-generiert – wird sichtbar als „KI“ gekennzeichnet (EU AI Act)
          </label>
        </div>

        {error && <p className="mt-4 rounded-xl border border-danger/40 p-3 text-sm text-danger">{error}</p>}

        <div className="mt-7 flex flex-wrap items-center gap-3">
          <button type="button" disabled={Boolean(status)} onClick={() => save(true)} className="btn btn-gradient flex-1 !py-3 !text-base">
            {status ?? "Veröffentlichen"}
          </button>
          <button type="button" disabled={Boolean(status)} onClick={() => save(false)} className="btn btn-glass !py-3">
            Privat speichern
          </button>
          <button type="button" disabled={Boolean(status)} onClick={onClose} className="btn btn-glass !py-3">
            Verwerfen
          </button>
        </div>
      </div>
    </div>
  );
}
