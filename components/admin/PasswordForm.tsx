"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export function PasswordForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "error" | "ok"; text: string } | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setMessage(null);
    if (password.length < 10) return setMessage({ kind: "error", text: "Bitte mindestens 10 Zeichen." });
    if (password !== repeat) return setMessage({ kind: "error", text: "Die beiden Passwörter stimmen nicht überein." });
    setBusy(true);
    const { error } = await createClient().auth.updateUser({ password });
    setBusy(false);
    if (error) return setMessage({ kind: "error", text: error.message });
    setPassword("");
    setRepeat("");
    setMessage({ kind: "ok", text: "Neues Passwort gespeichert." });
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="glass flex flex-col gap-3 rounded-[24px] p-5">
      <label className="flex flex-col gap-1 text-sm">
        Neues Passwort
        <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className="input" required />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Wiederholen
        <input type="password" autoComplete="new-password" value={repeat} onChange={(e) => setRepeat(e.target.value)} className="input" required />
      </label>
      {message && (
        <p className={`rounded-lg border p-3 text-sm ${message.kind === "error" ? "border-danger/40 text-danger" : "border-success/40 text-success"}`}>
          {message.text}
        </p>
      )}
      <button type="submit" disabled={busy} className="btn btn-gradient">
        {busy ? "Speichert …" : "Passwort speichern"}
      </button>
    </form>
  );
}
