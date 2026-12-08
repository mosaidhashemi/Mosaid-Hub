import { ApiKeys, type ApiKeyRow } from "@/components/admin/ApiKeys";
import { EmbeddingBackfill } from "@/components/admin/EmbeddingBackfill";
import { McpSetup } from "@/components/admin/McpSetup";
import { aiAvailable } from "@/lib/ai";
import { getOrigin } from "@/lib/origin";
import { createClient } from "@/lib/supabase/server";

const TOOLS = [
  ["search_library", "Bibliothek durchsuchen – nach Wörtern oder nach Bedeutung, inkl. privater Einträge"],
  ["get_item", "Eintrag vollständig lesen (Prompt, Parameter, SKILL.md, Links)"],
  ["fill_template", "Prompt-Vorlage mit {{Platzhaltern}} ausfüllen"],
  ["list_collections", "Sammlungen auflisten"],
  ["save_prompt", "Neuen Prompt/Skill speichern (Schlüssel mit Schreibrecht, standardmäßig privat)"],
  ["save_variation", "Variante eines Eintrags speichern – erscheint im Versionsbaum"],
];

export default async function McpPage() {
  const supabase = await createClient();
  const [origin, keys, total, missing] = await Promise.all([
    getOrigin(),
    supabase.from("api_keys").select("id,name,prefix,scope,created_at,last_used_at").order("created_at", { ascending: false }),
    supabase.from("items").select("id", { count: "exact", head: true }),
    supabase.from("items").select("id", { count: "exact", head: true }).is("embedding", null),
  ]);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-10">
      <div>
        <h1 className="text-2xl font-bold">KI & MCP</h1>
        <p className="text-sm text-muted">
          Verbinde deine Bibliothek mit Claude, Cursor und anderen KI-Apps. Dann kannst du dort sagen: „Such mir meinen
          Cyberpunk-Prompt“ oder „Speichere diesen Prompt in meinem Hub“.
        </p>
      </div>

      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-bold">1. Schlüssel anlegen</h2>
        <p className="text-sm text-muted">
          Ein Schlüssel gilt für die API und den MCP-Server. „Lesen“ reicht zum Suchen; zum Speichern aus Claude brauchst
          du „Lesen + Schreiben“. Für jede App einen eigenen Schlüssel – so kannst du einzelne sperren.
        </p>
        <ApiKeys keys={(keys.data ?? []) as ApiKeyRow[]} />
      </section>

      <section className="glass flex flex-col gap-4 rounded-[24px] p-6">
        <h2 className="text-xl font-bold">2. In KI-Apps verbinden</h2>
        <p className="text-sm text-muted">
          MCP-Adresse: <code className="font-mono text-text">{origin}/api/mcp</code>
        </p>
        <McpSetup origin={origin} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-bold">Was die KI damit kann</h2>
        <ul className="flex flex-col gap-2 text-sm">
          {TOOLS.map(([name, text]) => (
            <li key={name} className="flex flex-wrap gap-x-2">
              <code className="font-mono text-accent">{name}</code>
              <span className="text-muted">{text}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-bold">Suche nach Bedeutung</h2>
        {aiAvailable() ? (
          <EmbeddingBackfill missing={missing.count ?? 0} total={total.count ?? 0} />
        ) : (
          <p className="text-sm text-muted">Läuft automatisch, sobald die Seite auf Vercel ist (KI über das Vercel AI Gateway).</p>
        )}
      </section>

      <section className="flex flex-col gap-2 text-sm text-muted">
        <h2 className="text-xl font-bold text-text">REST-API</h2>
        <p>
          Für Websites und Automationen (z. B. n8n, Make):{" "}
          <code className="font-mono text-text">GET {origin}/api/v1/items?type=prompt&amp;q=…</code> – öffentlich ohne
          Schlüssel, mit <code className="font-mono">Authorization: Bearer mh_…</code> auch privat.{" "}
          <code className="font-mono text-text">POST {origin}/api/v1/items</code> legt Einträge an (Schreibrecht).
        </p>
      </section>
    </div>
  );
}
