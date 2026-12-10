"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import { MEDIA_BUCKET } from "@/lib/env";
import type { ItemType } from "@/lib/types";
import { randomSuffix, safeFileName, slugify } from "@/lib/utils";

export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

export const MODEL_SUGGESTIONS = [
  "Midjourney",
  "GPT Image",
  "Flux",
  "Stable Diffusion",
  "Ideogram",
  "Krea",
  "Kling",
  "Runway",
  "Sora",
  "Veo",
  "Seedance",
  "ChatGPT",
  "Claude",
  "Gemini",
];

export function typeForFile(file: File | null | undefined): ItemType {
  if (!file) return "prompt";
  if (file.type.startsWith("image/")) return "image";
  if (file.type.startsWith("video/")) return "video";
  if (file.type.startsWith("audio/") || /\.(mp3|wav|m4a|aac|ogg|flac|opus)$/i.test(file.name)) return "music";
  return "data";
}

/** MIME-Typ einer Datei – manche Browser liefern für Audio keinen, dann aus der Endung ableiten. */
export function mimeFor(file: File): string {
  if (file.type) return file.type;
  const ext = file.name.split(".").pop()?.toLowerCase();
  const byExt: Record<string, string> = {
    mp3: "audio/mpeg",
    wav: "audio/wav",
    m4a: "audio/mp4",
    aac: "audio/aac",
    ogg: "audio/ogg",
    flac: "audio/flac",
    opus: "audio/opus",
  };
  return (ext && byExt[ext]) || "application/octet-stream";
}

export function titleFrom(text: string, fallback = "Neuer Eintrag") {
  const words = text.replace(/\s+/g, " ").trim().split(" ").filter(Boolean).slice(0, 7).join(" ");
  if (!words) return fallback;
  return words.length > 70 ? `${words.slice(0, 70)}…` : words;
}

export async function uploadItemFile(supabase: SupabaseClient, itemId: string, file: File, prefix = "") {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(`„${file.name}“ ist größer als 50 MB. Lange Videos bitte bei YouTube/Vimeo hochladen und verlinken.`);
  }
  const path = `items/${itemId}/${prefix}${Date.now()}-${safeFileName(file.name)}`;
  const { error } = await supabase.storage
    .from(MEDIA_BUCKET)
    .upload(path, file, { contentType: mimeFor(file), upsert: false });
  if (error) throw new Error(`Upload fehlgeschlagen: ${error.message}`);
  return path;
}

export type NewItemInput = {
  type: ItemType;
  title: string;
  slug?: string;
  description?: string | null;
  prompt?: string | null;
  negative_prompt?: string | null;
  model?: string | null;
  params?: Record<string, unknown>;
  data?: unknown;
  lyrics?: string | null;
  body_md?: string | null;
  ai_generated?: boolean;
  external_url?: string | null;
  /** Vorschaubild als Adresse (z. B. Cover von Spotify), wenn keine Datei hochgeladen wird */
  thumb_url?: string | null;
  tags?: string[];
  is_public?: boolean;
  is_featured?: boolean;
  parent_id?: string | null;
  file?: File | null;
  thumb?: File | null;
  collectionIds?: string[];
};

/** Suche nach Bedeutung aktualisieren (läuft im Hintergrund weiter, auch nach Seitenwechsel). */
export function refreshEmbedding(ids: string[]) {
  // Nur auf der Website (die Browser-Erweiterung hat keinen Hub-Login per Cookie; dort per „Nachberechnen“)
  if (!ids.length || typeof location === "undefined" || !location.protocol.startsWith("http")) return;
  fetch("/api/ai/embed", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ids }),
    keepalive: true,
  }).catch(() => {});
}

export type AiSuggestion = { title: string; description: string; tags: string[] };

/** KI-Vorschlag für Titel, Beschreibung und Tags. */
export async function suggestMetadata(input: {
  type?: string;
  title?: string;
  description?: string;
  prompt?: string;
  body_md?: string;
  model?: string;
  url?: string;
}): Promise<AiSuggestion> {
  const response = await fetch("/api/ai/suggest", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await response.json().catch(() => ({ error: "Keine Antwort vom KI-Dienst." }));
  if (!response.ok) throw new Error(data.error ?? "KI-Vorschlag fehlgeschlagen.");
  return data as AiSuggestion;
}

/** Legt einen Eintrag an (inkl. Datei-Upload und Sammlungen) und gibt id + slug zurück. */
export async function createItem(supabase: SupabaseClient, input: NewItemInput) {
  const id = crypto.randomUUID();
  const filePath = input.file ? await uploadItemFile(supabase, id, input.file) : null;
  const thumbPath = input.thumb ? await uploadItemFile(supabase, id, input.thumb, "thumb-") : null;

  const row = {
    id,
    type: input.type,
    title: input.title.trim() || "Neuer Eintrag",
    description: input.description?.trim() || null,
    prompt: input.prompt?.trim() || null,
    negative_prompt: input.negative_prompt?.trim() || null,
    model: input.model?.trim() || null,
    params: input.params ?? {},
    data: input.data ?? null,
    lyrics: input.lyrics?.trim() || null,
    body_md: input.body_md?.trim() || null,
    ai_generated: Boolean(input.ai_generated),
    external_url: input.external_url?.trim() || null,
    tags: input.tags ?? [],
    is_public: Boolean(input.is_public),
    is_featured: Boolean(input.is_featured),
    parent_id: input.parent_id ?? null,
    file_path: filePath,
    file_mime: input.file ? mimeFor(input.file) : null,
    thumb_path: thumbPath ?? (input.thumb_url || null),
  };

  const baseSlug = slugify(input.slug || row.title);
  for (let attempt = 0; attempt < 4; attempt++) {
    const slug = attempt === 0 ? baseSlug : `${baseSlug}-${randomSuffix()}`;
    const { error } = await supabase.from("items").insert({ ...row, slug });
    if (!error) {
      if (input.collectionIds?.length) {
        await supabase
          .from("collection_items")
          .insert(input.collectionIds.map((collection_id) => ({ collection_id, item_id: id })));
      }
      refreshEmbedding([id]);
      return { id, slug };
    }
    if (error.code !== "23505") throw new Error(error.message);
  }
  throw new Error("Kein freier Slug gefunden.");
}

/** Sammlungszuordnung eines Eintrags auf genau diese IDs setzen. */
export async function setItemCollections(supabase: SupabaseClient, itemId: string, next: string[], current: string[]) {
  const toAdd = next.filter((id) => !current.includes(id));
  const toRemove = current.filter((id) => !next.includes(id));
  if (toAdd.length) {
    const { error } = await supabase
      .from("collection_items")
      .insert(toAdd.map((collection_id) => ({ collection_id, item_id: itemId })));
    if (error) throw new Error(error.message);
  }
  if (toRemove.length) {
    const { error } = await supabase
      .from("collection_items")
      .delete()
      .eq("item_id", itemId)
      .in("collection_id", toRemove);
    if (error) throw new Error(error.message);
  }
}

export type DeletableItem = { id: string; file_path: string | null; thumb_path: string | null };

/**
 * Löscht Einträge samt ihren Dateien im Speicher.
 * Gelöscht wird nur, was im eigenen Ordner `items/{id}/` liegt (auch ältere, ersetzte Uploads) –
 * Links auf Website-Dateien (/musik/…) oder fremde URLs bleiben unangetastet.
 */
export async function deleteItems(supabase: SupabaseClient, items: DeletableItem[]) {
  if (!items.length) return 0;
  const ids = items.map((item) => item.id);
  const { error } = await supabase.from("items").delete().in("id", ids);
  if (error) throw new Error(error.message);

  const paths = new Set<string>();
  await Promise.all(
    items.map(async (item) => {
      const folder = `items/${item.id}`;
      for (const path of [item.file_path, item.thumb_path]) {
        if (path && path.startsWith(`${folder}/`)) paths.add(path);
      }
      const { data } = await supabase.storage.from(MEDIA_BUCKET).list(folder, { limit: 1000 });
      for (const file of data ?? []) if (file.id && file.name) paths.add(`${folder}/${file.name}`);
    }),
  );
  // Dateien sind Nebensache: Scheitert das Aufräumen, ist der Eintrag trotzdem weg.
  if (paths.size) await supabase.storage.from(MEDIA_BUCKET).remove([...paths]).catch(() => {});
  return ids.length;
}
