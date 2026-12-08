"use client";

import { useState } from "react";
import { CopyButton } from "@/components/CopyButton";

function Snippet({ title, hint, code }: { title: string; hint?: React.ReactNode; code: string }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">{title}</h3>
        <CopyButton text={code} />
      </div>
      {hint && <p className="text-xs leading-relaxed text-muted">{hint}</p>}
      <pre className="scroll-thin overflow-x-auto rounded-xl border border-line bg-sunken p-3 font-mono text-xs leading-relaxed">
        {code}
      </pre>
    </div>
  );
}

/** Fertige Konfigurationen, um den MCP-Server in Claude, Cursor & Co. zu verbinden. */
export function McpSetup({ origin }: { origin: string }) {
  const [key, setKey] = useState("");
  const token = key.trim() || "mh_DEIN_SCHLUESSEL";
  const url = `${origin}/api/mcp`;

  return (
    <div className="flex flex-col gap-6">
      <label className="flex flex-col gap-1 text-sm">
        Deinen Schlüssel hier einfügen – er wird nur in die Vorlagen unten eingesetzt (nicht gespeichert):
        <input
          value={key}
          onChange={(e) => setKey(e.target.value)}
          placeholder="mh_…"
          className="input font-mono text-xs"
          autoComplete="off"
          spellCheck={false}
        />
      </label>

      <Snippet
        title="Claude Code (Terminal)"
        hint="Einmal im Terminal ausführen. Danach kennt Claude Code deine Bibliothek in jedem Projekt (mit --scope user)."
        code={`claude mcp add --transport http --scope user creative-hub ${url} --header "Authorization: Bearer ${token}"`}
      />
      <Snippet
        title="Cursor"
        hint={<>In ~/.cursor/mcp.json eintragen (oder Einstellungen → MCP → Add new MCP Server).</>}
        code={JSON.stringify({ mcpServers: { "creative-hub": { url, headers: { Authorization: `Bearer ${token}` } } } }, null, 2)}
      />
      <Snippet
        title="Claude Desktop"
        hint={
          <>
            Einstellungen → Entwickler → Konfiguration bearbeiten (claude_desktop_config.json). Benötigt Node.js; danach
            Claude Desktop neu starten.
          </>
        }
        code={JSON.stringify(
          {
            mcpServers: {
              "creative-hub": {
                command: "npx",
                args: ["-y", "mcp-remote", url, "--header", "Authorization:${AUTH_HEADER}"],
                env: { AUTH_HEADER: `Bearer ${token}` },
              },
            },
          },
          null,
          2,
        )}
      />
      <Snippet
        title="Claude-App / claude.ai (eigener Connector)"
        hint={
          <>
            Einstellungen → Connectors → Eigenen Connector hinzufügen → diese Adresse. Hier steckt der Schlüssel in der
            Adresse – nimm dafür am besten einen eigenen Schlüssel nur mit Leserecht.
          </>
        }
        code={`${url}?key=${token}`}
      />
    </div>
  );
}
