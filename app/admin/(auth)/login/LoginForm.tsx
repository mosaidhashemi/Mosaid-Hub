"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export function LoginForm() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">("login");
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
      router.replace("/admin");
      router.refresh();
      return;
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    setBusy(false);
    if (error) {
      setMessage({ kind: "error", text: translate(error.message) });
      return;
    }
    if (data.session) {
      router.replace("/admin");
      router.refresh();
      return;
    }
    setMessage({
      kind: "info",
      text: "Fast geschafft: Bitte bestätige deine E-Mail-Adresse über den Link in der E-Mail und melde dich dann an.",
    });
    setMode("login");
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
      <label className="flex flex-col gap-1 text-sm">
        Passwort
        <input
          type="password"
          required
          minLength={8}
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="input"
        />
      </label>
      {message && (
        <p
          className={`rounded-lg border p-3 text-sm ${message.kind === "error" ? "border-danger/40 text-danger" : "border-accent/40 text-accent"}`}
        >
          {message.text}
        </p>
      )}
      <button type="submit" disabled={busy} className="btn btn-gradient mt-2 !py-3">
        {busy ? "Bitte warten …" : mode === "login" ? "Anmelden" : "Konto erstellen"}
      </button>
      <button
        type="button"
        onClick={() => {
          setMode(mode === "login" ? "signup" : "login");
          setMessage(null);
        }}
        className="text-sm text-muted hover:text-text"
      >
        {mode === "login" ? "Noch kein Konto? Einmalig registrieren" : "Schon registriert? Anmelden"}
      </button>
    </form>
  );
}

function translate(message: string) {
  if (/invalid login credentials/i.test(message)) return "E-Mail oder Passwort ist falsch.";
  if (/email not confirmed/i.test(message)) return "Bitte bestätige zuerst deine E-Mail-Adresse.";
  if (/already registered/i.test(message)) return "Diese E-Mail ist bereits registriert. Bitte melde dich an.";
  if (/signups not allowed/i.test(message)) return "Neue Registrierungen sind deaktiviert.";
  if (/password/i.test(message)) return `Passwort: ${message}`;
  return message;
}
