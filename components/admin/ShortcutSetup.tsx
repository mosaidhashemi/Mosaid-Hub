"use client";

import { KeyRound } from "lucide-react";
import { useState } from "react";
import { createApiKey } from "@/components/admin/ApiKeys";
import { CopyButton } from "@/components/CopyButton";

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent/15 text-xs font-bold text-accent">{n}</span>
      <div className="min-w-0 flex-1 text-sm leading-relaxed">{children}</div>
    </li>
  );
}

function Code({ children }: { children: React.ReactNode }) {
  return <code className="break-all rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[12.5px]">{children}</code>;
}

function Recipe({
  title,
  types,
  field,
  fieldType,
  url,
  apiKey,
}: {
  title: string;
  types: string;
  field: string;
  fieldType: string;
  url: string;
  apiKey: string | null;
}) {
  return (
    <div className="glass flex flex-col gap-3 rounded-2xl p-5">
      <h3 className="font-semibold">Kurzbefehl „{title}“</h3>
      <ol className="flex flex-col gap-3">
        <Step n={1}>
          App <b>Kurzbefehle</b> öffnen → <b>+</b> → oben als Namen <Code>{title}</Code> eintragen.
        </Step>
        <Step n={2}>
          Unten auf <b>ⓘ</b> (bzw. „Details“) → <b>Im Share-Sheet anzeigen</b> einschalten. Bei „Empfängt“ nur <b>{types}</b>{" "}
          auswählen.
        </Step>
        <Step n={3}>
          Aktion <b>Inhalte von URL abrufen</b> hinzufügen und einstellen:
          <ul className="mt-2 flex flex-col gap-1.5 pl-1">
            <li className="flex flex-wrap items-center gap-2">
              URL: <Code>{url}</Code> <CopyButton text={url} label="" />
            </li>
            <li>
              „Mehr anzeigen“ → Methode <Code>POST</Code>
            </li>
            <li className="flex flex-wrap items-center gap-2">
              Header hinzufügen: Schlüssel <Code>x-api-key</Code>, Wert: {apiKey ? <><Code>{apiKey.slice(0, 12)}…</Code> <CopyButton text={apiKey} label="Schlüssel kopieren" /></> : "dein Schlüssel (oben erstellen)"}
            </li>
            <li>
              Anfragetext: <b>Formular</b> → neues Feld <b>{fieldType}</b>, Schlüssel <Code>{field}</Code>, Wert:{" "}
              <b>Kurzbefehleingabe</b>
            </li>
          </ul>
        </Step>
        <Step n={4}>
          Aktion <b>Mitteilung anzeigen</b> hinzufügen, als Text <b>Inhalte von URL</b> wählen. Fertig – du siehst danach z. B.
          „Datei gespeichert ✓“.
        </Step>
      </ol>
    </div>
  );
}

/** Schlüssel + Anleitung für die beiden iPhone-Kurzbefehle (Teilen-Menü → Creative Hub). */
export function ShortcutSetup({ inboxUrl }: { inboxUrl: string }) {
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const url = `${inboxUrl}?antwort=text`;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 rounded-2xl border border-line p-4">
        <p className="text-sm text-muted">
          Der Kurzbefehl braucht einen eigenen Schlüssel mit Schreibrecht. Er wird nur einmal angezeigt – am besten direkt in
          die Kurzbefehle übernehmen. Sperren kannst du ihn jederzeit unter „KI & MCP“.
        </p>
        {apiKey ? (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-emerald-500/40 p-3">
            <code className="min-w-0 flex-1 break-all font-mono text-xs">{apiKey}</code>
            <CopyButton text={apiKey} />
          </div>
        ) : (
          <button
            type="button"
            disabled={busy}
            className="btn btn-primary self-start"
            onClick={async () => {
              setBusy(true);
              setError(null);
              try {
                setApiKey(await createApiKey("iPhone-Kurzbefehl", "write"));
              } catch (err) {
                setError((err as Error).message);
              }
              setBusy(false);
            }}
          >
            <KeyRound className="h-4 w-4" /> {busy ? "Erstelle …" : "Schlüssel für das iPhone erstellen"}
          </button>
        )}
        {error && <p className="text-sm text-danger">{error}</p>}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Recipe title="Foto → Hub" types="Bilder, Medien und Dateien" field="file" fieldType="Datei" url={url} apiKey={apiKey} />
        <Recipe title="Text & Link → Hub" types="Text und URLs" field="text" fieldType="Text" url={url} apiKey={apiKey} />
      </div>
      <p className="text-xs text-muted">
        So landet es: Fotos, Videos und Audio → Bibliothek (privat, Tag „iphone“). Text → Prompt. Ein Link → „Wissen & Links“;
        YouTube-, Vimeo-, Spotify- und SoundCloud-Links → Bibliothek. Ein kurzer Text zum Link wird als Notiz gespeichert.
        Mehrere Fotos auf einmal: die Aktion aus Schritt 3 in „Wiederholen mit jedem Objekt“ legen und als Wert
        „Wiederholungsobjekt“ wählen.
      </p>
    </div>
  );
}
