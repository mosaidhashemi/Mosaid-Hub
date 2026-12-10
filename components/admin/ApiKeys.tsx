"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CopyButton } from "@/components/CopyButton";
import { createClient } from "@/lib/supabase/client";
import { formatDate } from "@/lib/utils";

export type ApiKeyRow = {
  id: string;
  name: string;
  prefix: string;
  scope: "read" | "write";
  created_at: string;
  last_used_at: string | null;
};

function base64url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function sha256Hex(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Neuen API-Schlüssel anlegen – gespeichert wird nur der Hash, der Schlüssel ist nur jetzt sichtbar. */
export async function createApiKey(name: string, scope: "read" | "write") {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  const key = `mh_${base64url(bytes)}`;
  const { error } = await createClient()
    .from("api_keys")
    .insert({ name: name.trim() || "Website", prefix: key.slice(0, 10), key_hash: await sha256Hex(key), scope });
  if (error) throw new Error(error.message);
  return key;
}

export function ApiKeys({ keys }: { keys: ApiKeyRow[] }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [scope, setScope] = useState<"read" | "write">("read");
  const [created, setCreated] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    let key: string;
    try {
      key = await createApiKey(name, scope);
    } catch (err) {
      setBusy(false);
      return setError((err as Error).message);
    }
    setBusy(false);
    setCreated(key);
    setName("");
    router.refresh();
  }

  async function remove(id: string) {
    if (!confirm("Schlüssel löschen? Websites, die ihn nutzen, verlieren den Zugriff.")) return;
    await createClient().from("api_keys").delete().eq("id", id);
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-4">
      {created && (
        <div className="flex flex-col gap-2 rounded-lg border border-emerald-500/40 p-3 text-sm">
          <p className="text-success">Neuer Schlüssel – nur jetzt sichtbar, bitte sicher speichern:</p>
          <div className="flex items-center gap-2">
            <code className="flex-1 break-all rounded bg-surface-2 p-2 font-mono text-xs">{created}</code>
            <CopyButton text={created} />
          </div>
          <p className="text-xs text-muted">
            Nur serverseitig oder in deinen KI-Apps verwenden (z. B. MCP-Konfiguration), nie im Browser-Code deiner
            Websites. Unten bei „In KI-Apps verbinden“ ist er schon eingesetzt.
          </p>
        </div>
      )}

      <form onSubmit={create} className="flex flex-wrap gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Name, z. B. baumaxx.de"
          className="input max-w-xs"
        />
        <select value={scope} onChange={(e) => setScope(e.target.value as "read" | "write")} className="input max-w-[14rem]">
          <option value="read">Lesen (auch private)</option>
          <option value="write">Lesen + Schreiben</option>
        </select>
        <button type="submit" disabled={busy} className="btn btn-primary">
          Schlüssel erstellen
        </button>
      </form>
      {error && <p className="text-sm text-danger">{error}</p>}

      {keys.length > 0 && (
        <ul className="divide-y divide-line rounded-xl border border-line">
          {keys.map((k) => (
            <li key={k.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
              <div>
                <span className="font-medium">{k.name}</span>{" "}
                <code className="font-mono text-xs text-muted">{k.prefix}…</code>{" "}
                <span className="rounded bg-surface-2 px-1.5 py-0.5 text-[11px] text-muted">
                  {k.scope === "write" ? "Lesen + Schreiben" : "Lesen"}
                </span>
                <div className="text-xs text-muted">
                  erstellt {formatDate(k.created_at)}
                  {k.last_used_at ? ` · zuletzt genutzt ${formatDate(k.last_used_at)}` : " · noch nie genutzt"}
                </div>
              </div>
              <button type="button" onClick={() => remove(k.id)} className="btn btn-danger !px-3 !py-1 text-xs">
                Löschen
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
