"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import { strToU8, Zip, ZipDeflate, ZipPassThrough } from "fflate";
import { MEDIA_BUCKET } from "@/lib/env";
import { isUrlPath } from "@/lib/media";
import { ITEM_COLUMNS, TYPE_LABELS, type Item } from "@/lib/types";

/** Was exportiert wird: Tabelle → Dateiname, Spalten, Sortierung (für sicheres Blättern) */
const TABLES = [
  { table: "items", file: "eintraege", columns: ITEM_COLUMNS, order: "created_at" },
  { table: "collections", file: "sammlungen", columns: "*", order: "created_at" },
  { table: "collection_items", file: "sammlungen-zuordnung", columns: "*", order: "added_at" },
  { table: "bookmarks", file: "links", columns: "*", order: "created_at" },
  { table: "link_categories", file: "link-kategorien", columns: "*", order: "created_at" },
  { table: "creators", file: "stimmen-influencer-youtube", columns: "*", order: "created_at" },
  { table: "niches", file: "nischen", columns: "*", order: "created_at" },
  { table: "tools", file: "ki-stack", columns: "*", order: "sort" },
  { table: "profile", file: "profil", columns: "*", order: "id" },
] as const;

const PAGE = 1000;

export type ExportProgress = { step: string; done?: number; total?: number };
export type ExportResult = { blob: Blob; fileName: string; counts: Record<string, number>; files: number; missing: string[] };

async function fetchAll(supabase: SupabaseClient, table: string, columns: string, order: string) {
  const rows: Record<string, unknown>[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from(table)
      .select(columns)
      .order(order, { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw new Error(`${table}: ${error.message}`);
    rows.push(...((data ?? []) as unknown as Record<string, unknown>[]));
    if (!data || data.length < PAGE) return rows;
  }
}

function csvCell(value: unknown) {
  const text = value === null || value === undefined ? "" : Array.isArray(value) ? value.join(", ") : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

/** Tabelle für Excel/Numbers (Semikolon, UTF-8 mit BOM – so erkennt Excel die Umlaute). */
function itemsCsv(items: Item[]) {
  const head = ["Titel", "Art", "Modell", "Prompt", "Beschreibung", "Tags", "Link", "Datei", "Öffentlich", "KI-generiert", "Erstellt"];
  const lines = items.map((item) =>
    [
      item.title,
      TYPE_LABELS[item.type]?.singular ?? item.type,
      item.model,
      item.prompt,
      item.description,
      item.tags,
      item.external_url,
      item.file_path,
      item.is_public ? "ja" : "nein",
      item.ai_generated ? "ja" : "nein",
      item.created_at?.slice(0, 10),
    ]
      .map(csvCell)
      .join(";"),
  );
  return `﻿${[head.map(csvCell).join(";"), ...lines].join("\r\n")}\r\n`;
}

/** Alle Prompts gut lesbar als eine Datei. */
function promptsMarkdown(items: Item[]) {
  const withPrompt = items.filter((item) => item.prompt?.trim());
  const parts = withPrompt.map((item) => {
    const meta = [TYPE_LABELS[item.type]?.singular, item.model, item.tags.length ? item.tags.map((t) => `#${t}`).join(" ") : null]
      .filter(Boolean)
      .join(" · ");
    const negative = item.negative_prompt ? `\n\nNegativ-Prompt:\n\n\`\`\`\n${item.negative_prompt}\n\`\`\`` : "";
    return `## ${item.title}\n\n${meta}\n\n\`\`\`\n${item.prompt}\n\`\`\`${negative}\n`;
  });
  return `# Alle Prompts – Creative Hub\n\n${withPrompt.length} Prompts, exportiert am ${new Date().toLocaleString("de-DE")}\n\n${parts.join("\n")}`;
}

function readme(counts: Record<string, number>, files: number, withFiles: boolean, missing: string[]) {
  return [
    "CREATIVE HUB – DATENSICHERUNG",
    `Erstellt am ${new Date().toLocaleString("de-DE")}`,
    "",
    "Inhalt",
    "------",
    "alle-prompts.md         Alle Prompts gut lesbar (mit jedem Texteditor öffnen)",
    "eintraege.csv           Alle Einträge als Tabelle (Excel, Numbers, Google Tabellen)",
    "daten/*.json            Vollständige Daten aller Bereiche – damit lässt sich der Hub wiederherstellen",
    withFiles ? "dateien/                Deine hochgeladenen Fotos, Videos, Songs und Sprachproben" : "(ohne Dateien exportiert)",
    "",
    "Anzahl",
    "------",
    ...Object.entries(counts).map(([name, count]) => `${name.padEnd(28)} ${count}`),
    withFiles ? `${"dateien".padEnd(28)} ${files}` : "",
    missing.length ? `\nNicht gefunden (Datei fehlte im Speicher): ${missing.join(", ")}` : "",
    "",
    "Hinweis: YouTube-, Vimeo- und Spotify-Videos liegen beim Anbieter – gesichert ist der Link.",
    "Diese Datei enthält private Inhalte. Bitte sicher aufbewahren.",
    "",
  ].join("\n");
}

/** Erstellt die komplette Sicherung als ZIP – läuft im Browser, mit deinem Login. */
export async function exportEverything(
  supabase: SupabaseClient,
  { withFiles, onProgress }: { withFiles: boolean; onProgress: (progress: ExportProgress) => void },
): Promise<ExportResult> {
  const stamp = new Date().toISOString().slice(0, 10);
  const root = `creative-hub-sicherung-${stamp}`;
  const chunks: Uint8Array[] = [];
  let finished: (blob: Blob) => void = () => {};
  let failed: (error: Error) => void = () => {};
  const done = new Promise<Blob>((resolve, reject) => {
    finished = resolve;
    failed = reject;
  });
  const zip = new Zip((error, data, final) => {
    if (error) return failed(error);
    chunks.push(data);
    if (final) finished(new Blob(chunks as BlobPart[], { type: "application/zip" }));
  });
  const addText = (path: string, text: string) => {
    const entry = new ZipDeflate(`${root}/${path}`, { level: 6 });
    zip.add(entry);
    entry.push(strToU8(text), true);
  };

  // 1) Daten
  const data: Record<string, Record<string, unknown>[]> = {};
  const counts: Record<string, number> = {};
  for (const [index, spec] of TABLES.entries()) {
    onProgress({ step: "Daten werden gelesen …", done: index, total: TABLES.length });
    const rows = await fetchAll(supabase, spec.table, spec.columns, spec.order);
    data[spec.file] = rows;
    counts[spec.file] = rows.length;
    addText(`daten/${spec.file}.json`, JSON.stringify(rows, null, 2));
  }
  const items = data.eintraege as unknown as Item[];
  addText("eintraege.csv", itemsCsv(items));
  addText("alle-prompts.md", promptsMarkdown(items));

  // 2) Dateien aus dem Speicher (nur echte Uploads, keine Links)
  const paths = new Set<string>();
  if (withFiles) {
    for (const item of items) for (const path of [item.file_path, item.thumb_path]) if (path && !isUrlPath(path)) paths.add(path);
    for (const creator of data["stimmen-influencer-youtube"]) {
      const path = creator.audio_path as string | null;
      if (path && !isUrlPath(path)) paths.add(path);
    }
    for (const profile of data.profil) {
      for (const key of ["avatar_path", "intro_video_path"]) {
        const path = profile[key] as string | null;
        if (path && !isUrlPath(path)) paths.add(path);
      }
    }
  }
  const list = [...paths];
  const missing: string[] = [];
  let saved = 0;
  for (const [index, path] of list.entries()) {
    onProgress({ step: "Dateien werden gesichert …", done: index, total: list.length });
    const { data: blob, error } = await supabase.storage.from(MEDIA_BUCKET).download(path);
    if (error || !blob) {
      missing.push(path);
      continue;
    }
    // Fotos/Videos/Musik sind schon komprimiert – unverändert einpacken (schneller)
    const entry = new ZipPassThrough(`${root}/dateien/${path}`);
    zip.add(entry);
    entry.push(new Uint8Array(await blob.arrayBuffer()), true);
    saved += 1;
  }

  addText("LIESMICH.txt", readme(counts, saved, withFiles, missing));
  onProgress({ step: "ZIP wird erstellt …" });
  zip.end();
  const blob = await done;
  return { blob, fileName: `${root}.zip`, counts, files: saved, missing };
}

export const LAST_EXPORT_KEY = "hub-last-export";
