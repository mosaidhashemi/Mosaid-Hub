"use client";

import { Archive, Check, Download } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { exportEverything, LAST_EXPORT_KEY, type ExportProgress } from "@/lib/export";
import { createClient } from "@/lib/supabase/client";
import { timeAgo } from "@/lib/utils";

function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;
}

const subscribe = (callback: () => void) => {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
};

/** Knopf „Alles exportieren“: komplette Sicherung als ZIP (Daten + optional Dateien). */
export function DataExport() {
  const lastExport = useSyncExternalStore(subscribe, () => localStorage.getItem(LAST_EXPORT_KEY), () => null);
  const [withFiles, setWithFiles] = useState(true);
  const [progress, setProgress] = useState<ExportProgress | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setError(null);
    setResult(null);
    setProgress({ step: "Startet …" });
    try {
      const { blob, fileName, counts, files, missing } = await exportEverything(createClient(), { withFiles, onProgress: setProgress });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      const now = new Date().toISOString();
      localStorage.setItem(LAST_EXPORT_KEY, now);
      window.dispatchEvent(new StorageEvent("storage", { key: LAST_EXPORT_KEY }));
      setResult(
        `${fileName} (${formatSize(blob.size)}) – ${counts.eintraege} Einträge, ${counts.links} Links, ${counts["stimmen-influencer-youtube"]} Stimmen/Creator${
          withFiles ? `, ${files} Dateien` : ""
        }${missing.length ? ` · ${missing.length} Datei(en) fehlten im Speicher` : ""}`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
    setProgress(null);
  }

  const percent = progress?.total ? Math.round(((progress.done ?? 0) / progress.total) * 100) : null;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">
        Lädt alles als eine ZIP-Datei herunter: alle Einträge und Prompts, Links, Stimmen & Creator, Sammlungen, KI-Stack und
        Profil – als vollständige Daten (JSON), als Tabelle für Excel und als lesbare Prompt-Liste. Auf Wunsch mit allen
        hochgeladenen Fotos, Videos und Songs.
      </p>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={withFiles} onChange={(e) => setWithFiles(e.target.checked)} disabled={Boolean(progress)} />
        Mit Dateien (Fotos, Videos, Musik, Sprachproben)
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={run} disabled={Boolean(progress)} className="btn btn-gradient">
          {progress ? <Archive className="h-4 w-4 animate-pulse" /> : <Download className="h-4 w-4" />}
          {progress ? "Sicherung läuft …" : "Alles exportieren"}
        </button>
        <span className="text-xs text-muted">
          {lastExport ? `Letzte Sicherung auf diesem Gerät: ${timeAgo(lastExport)}` : "Auf diesem Gerät noch keine Sicherung."}
        </span>
      </div>
      {progress && (
        <div className="flex flex-col gap-1.5">
          <div className="h-2 overflow-hidden rounded-full bg-hover">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-violet-500 transition-all"
              style={{ width: `${percent ?? 100}%` }}
            />
          </div>
          <p className="text-xs text-muted">
            {progress.step}
            {progress.total ? ` ${Math.min((progress.done ?? 0) + 1, progress.total)}/${progress.total}` : ""}
          </p>
        </div>
      )}
      {result && (
        <p className="flex items-start gap-2 rounded-xl border border-emerald-500/40 p-3 text-sm">
          <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" /> <span className="break-all">{result}</span>
        </p>
      )}
      {error && <p className="rounded-xl border border-danger/40 p-3 text-sm text-danger">Export fehlgeschlagen: {error}</p>}
      <p className="text-xs text-muted">
        Tipp: Einmal im Monat sichern und die ZIP z. B. in iCloud Drive oder Google Drive ablegen. Im kostenlosen Supabase-Tarif
        gibt es keine automatischen Backups.
      </p>
    </div>
  );
}
