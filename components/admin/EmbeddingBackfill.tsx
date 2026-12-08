"use client";

import { Brain } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

/** Fehlende Embeddings (Suche nach Bedeutung) in Paketen nachberechnen. */
export function EmbeddingBackfill({ missing, total }: { missing: number; total: number }) {
  const router = useRouter();
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setError(null);
    let remaining = missing;
    let done = 0;
    try {
      for (let round = 0; round < 50 && remaining > 0; round++) {
        setStatus(`Berechne … ${done} erledigt, ${remaining} offen`);
        const response = await fetch("/api/ai/embed", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "{}",
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Fehler beim Berechnen.");
        if (!data.updated) break;
        done += data.updated;
        remaining = data.remaining;
      }
      setStatus(`Fertig: ${done} Einträge berechnet.`);
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setStatus(null);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted">
        {total - missing} von {total} Einträgen sind für die Suche nach Bedeutung und „Ähnliche Einträge“ vorbereitet.
        Neue und geänderte Einträge werden automatisch berechnet (Kosten: Bruchteile eines Cents). Voraussetzung:
        Guthaben im Vercel AI Gateway (vercel.com → Team → AI Gateway → Credits, z. B. 5 $ reichen sehr lange).
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={run} disabled={Boolean(status && !status.startsWith("Fertig")) || missing === 0} className="btn btn-glass">
          <Brain className="h-4 w-4" /> {missing === 0 ? "Alles berechnet" : `${missing} fehlende berechnen`}
        </button>
        {status && <span className="text-sm text-accent">{status}</span>}
      </div>
      {error && <p className="rounded-lg border border-danger/40 p-3 text-sm text-danger">{error}</p>}
    </div>
  );
}
