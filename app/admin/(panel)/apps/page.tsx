import { Bot, Download, Puzzle, Globe, MousePointerClick, Smartphone, TabletSmartphone } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { InstallAppButton } from "@/components/admin/InstallAppButton";
import { ShortcutSetup } from "@/components/admin/ShortcutSetup";
import { SUPABASE_URL } from "@/lib/env";
import extension from "@/public/downloads/extension.json";

export const metadata: Metadata = { title: "Apps & Erweiterung" };

function Section({ icon: Icon, title, children }: { icon: typeof Globe; title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="flex items-center gap-2.5 text-xl font-bold">
        <Icon className="h-5 w-5 text-accent" /> {title}
      </h2>
      {children}
    </section>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="glass flex flex-col gap-2 rounded-2xl p-5 text-sm leading-relaxed">
      <h3 className="font-semibold">{title}</h3>
      {children}
    </div>
  );
}

function Steps({ items }: { items: React.ReactNode[] }) {
  return (
    <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-muted marker:text-accent">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ol>
  );
}

function K({ children }: { children: React.ReactNode }) {
  return <code className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[12.5px] text-text">{children}</code>;
}

export default function AppsPage() {
  const v = `?v=${extension.version}`;
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-12">
      <div>
        <h1 className="text-2xl font-bold">Apps & Erweiterung</h1>
        <p className="text-sm text-muted">
          Dein Hub überall: als eigene App, als Seitenleiste in jedem Browser-Tab und im Teilen-Menü deines Handys – zum
          Suchen, Kopieren, Hineinziehen und Speichern.
        </p>
      </div>

      <Section icon={MousePointerClick} title="Schon jetzt im Hub: ziehen, einfügen, kopieren">
        <div className="grid gap-4 sm:grid-cols-2">
          <Card title="Hineinziehen & Einfügen">
            <p className="text-muted">
              Dateien, Fotos, Bilder aus anderen Tabs, Links oder Text einfach <b className="text-text">irgendwo ins Hub-Fenster ziehen</b>{" "}
              – oder mit <K>⌘V</K> / <K>Strg+V</K> einfügen. Das Speichern-Fenster öffnet sich vorausgefüllt.
            </p>
          </Card>
          <Card title="Herausziehen & Kopieren">
            <p className="text-muted">
              Den <b className="text-text">„Kopieren“-Knopf</b> kannst du auch packen und direkt in ChatGPT, Midjourney, Kling & Co. ziehen.
              Auf der Detailseite eines Bildes gibt es <b className="text-text">„Bild kopieren“</b> – danach mit <K>⌘V</K> einfügen.
            </p>
          </Card>
        </div>
      </Section>

      <Section icon={TabletSmartphone} title="Als App installieren (Mac, PC, Handy)">
        <InstallAppButton />
        <div className="grid gap-4 sm:grid-cols-2">
          <Card title="Chrome, Edge, Brave (Mac & Windows)">
            <Steps
              items={[
                <>In der Adressleiste auf das Symbol <b className="text-text">„App installieren“</b> klicken (Bildschirm mit Pfeil).</>,
                <>Oder Menü <K>⋮</K> → „Streamen, speichern und teilen“ → „Seite als App installieren“ (Edge: „Apps“ → „Diese Website als App installieren“).</>,
                <>Der Hub öffnet sich im eigenen Fenster mit Symbol im Dock bzw. in der Taskleiste.</>,
              ]}
            />
          </Card>
          <Card title="Safari (Mac)">
            <Steps items={[<>Menü <b className="text-text">Ablage → Zum Dock hinzufügen</b>.</>, <>Der Hub erscheint als App im Dock.</>]} />
          </Card>
          <Card title="iPhone & iPad">
            <Steps
              items={[
                <>In Safari mosaidhub.com öffnen und anmelden.</>,
                <>Teilen-Knopf → <b className="text-text">Zum Home-Bildschirm</b>.</>,
                <>Zum Speichern aus anderen Apps: Kurzbefehle unten einrichten.</>,
              ]}
            />
          </Card>
          <Card title="Android">
            <Steps
              items={[
                <>In Chrome mosaidhub.com öffnen und anmelden.</>,
                <>Menü <K>⋮</K> → <b className="text-text">App installieren</b>.</>,
                <>Danach steht <b className="text-text">„Creative Hub“ im Teilen-Menü</b> – für Fotos, Videos, Musik, Texte und Links.</>,
              ]}
            />
          </Card>
        </div>
      </Section>

      <Section icon={Puzzle} title="Browser-Erweiterung">
        <p className="text-sm text-muted">
          Deine Bibliothek als <b className="text-text">Seitenleiste neben jeder Webseite</b>: suchen, Prompts und Bilder kopieren oder
          direkt in ChatGPT, Midjourney, Kling & Co. ziehen. Und von jeder Seite aus speichern – per Rechtsklick
          (Bild, markierter Text, Link, ganze Seite, YouTube-Video) oder per Drag & Drop in die Seitenleiste. Anmeldung mit
          deinem Hub-Konto. Tastenkürzel: <K>Alt+Shift+H</K>.
        </p>
        <div className="flex flex-wrap gap-3">
          <a href={`/downloads/creative-hub-chrome.zip${v}`} download className="btn btn-gradient">
            <Download className="h-4 w-4" /> Chrome, Edge, Brave, Arc (ZIP)
          </a>
          <a href={`/downloads/creative-hub-firefox.zip${v}`} download className="btn btn-glass">
            <Download className="h-4 w-4" /> Firefox (ZIP)
          </a>
          <span className="self-center text-xs text-muted">Version {extension.version}</span>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Card title="Chrome, Edge, Brave, Arc">
            <Steps
              items={[
                <>ZIP herunterladen und <b className="text-text">entpacken</b> (Doppelklick) – den Ordner an einem festen Ort ablegen.</>,
                <>
                  <K>chrome://extensions</K> öffnen (Edge: <K>edge://extensions</K>, Brave: <K>brave://extensions</K>).
                </>,
                <>Oben rechts den <b className="text-text">Entwicklermodus</b> einschalten.</>,
                <><b className="text-text">„Entpackte Erweiterung laden“</b> → den entpackten Ordner wählen.</>,
                <>Über das Puzzle-Symbol „Creative Hub“ anheften, anklicken und anmelden.</>,
              ]}
            />
          </Card>
          <Card title="Firefox">
            <Steps
              items={[
                <>Firefox installiert dauerhaft nur von Mozilla signierte Erweiterungen (kostenlos, nur für dich).</>,
                <>
                  Auf <K>addons.mozilla.org/developers</K> anmelden → „Neues Add-on einreichen“ →{" "}
                  <b className="text-text">„Auf eigene Faust“</b> → die Firefox-ZIP hochladen.
                </>,
                <>Nach der automatischen Prüfung (meist wenige Minuten) die signierte Datei herunterladen und in Firefox öffnen.</>,
                <>
                  Nur zum Ausprobieren ohne Signatur: <K>about:debugging</K> → „Dieser Firefox“ → „Temporäres Add-on laden“
                  (bis zum Neustart).
                </>,
              ]}
            />
          </Card>
        </div>
      </Section>

      <Section icon={Smartphone} title="iPhone & iPad: Teilen → Creative Hub">
        <p className="text-sm text-muted">
          iOS erlaubt Web-Apps kein eigenes Teilen-Ziel – dafür gibt es zwei Kurzbefehle (je 2 Aktionen, einmal einrichten).
          Danach findest du sie im Teilen-Menü von Fotos, Safari, Notizen, YouTube usw.
        </p>
        <ShortcutSetup inboxUrl={`${SUPABASE_URL}/functions/v1/hub-inbox`} />
      </Section>

      <Section icon={Bot} title="Claude, Cursor & andere KI-Apps">
        <p className="text-sm text-muted">
          Per MCP greifen Claude und Cursor direkt auf deine Bibliothek zu („Such meinen Cyberpunk-Prompt“).{" "}
          <Link href="/admin/mcp" className="text-accent hover:underline">
            Zur Einrichtung unter „KI & MCP“ →
          </Link>
        </p>
      </Section>
    </div>
  );
}
