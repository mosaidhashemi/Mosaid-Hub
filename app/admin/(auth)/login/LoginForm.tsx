"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { safeNext } from "@/lib/safe-redirect";
import { createClient } from "@/lib/supabase/client";

/** Anmeldung nur mit E-Mail und Passwort – neue Konten werden nicht angelegt. */
export function LoginForm({ next }: { next?: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "reset">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "error" | "info"; text: string } | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    const supabase = createClient();

    if (mode === "login") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setMessage({ kind: "error", text: translate(error.message) });
        setBusy(false);
        return;
      }
      router.replace(safeNext(next, "/"));
      router.refresh();
      return;
    }

    // Passwort vergessen: Link per E-Mail, danach neues Passwort setzen
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?weiter=${encodeURIComponent("/admin/passwort")}`,
    });
    setBusy(false);
    if (error) {
      setMessage({ kind: "error", text: translate(error.message) });
      return;
    }
    setMessage({
      kind: "info",
      text: "Falls ein Konto mit dieser E-Mail existiert, ist ein Link zum Zurücksetzen unterwegs. Bitte schau in dein Postfach.",
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-sm">
        E-Mail
        <input
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="input"
        />
      </label>
      {mode === "login" && (
        <label className="flex flex-col gap-1 text-sm">
          Passwort
          <input
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="input"
          />
        </label>
      )}
      {message && (
        <p
          className={`rounded-lg border p-3 text-sm ${message.kind === "error" ? "border-danger/40 text-danger" : "border-accent/40 text-accent"}`}
        >
          {message.text}
        </p>
      )}
      <button type="submit" disabled={busy} className="btn btn-gradient mt-2 !py-3">
        {busy ? "Bitte warten …" : mode === "login" ? "Anmelden" : "Link zum Zurücksetzen senden"}
      </button>
      <button
        type="button"
        onClick={() => {
          setMode(mode === "login" ? "reset" : "login");
          setMessage(null);
        }}
        className="text-sm text-muted hover:text-text"
      >
        {mode === "login" ? "Passwort vergessen?" : "Zurück zur Anmeldung"}
      </button>
    </form>
  );
}

function translate(message: string) {
  if (/invalid login credentials/i.test(message)) return "E-Mail oder Passwort ist falsch.";
  if (/email not confirmed/i.test(message)) return "Bitte bestätige zuerst deine E-Mail-Adresse.";
  if (/rate limit|too many/i.test(message)) return "Zu viele Versuche. Bitte warte kurz und versuche es erneut.";
  if (/password/i.test(message)) return `Passwort: ${message}`;
  return message;
}
