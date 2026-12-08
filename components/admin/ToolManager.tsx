"use client";

import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { StarRating } from "@/components/StarRating";
import { createClient } from "@/lib/supabase/client";
import { STARTER_TOOLS, TOOL_CATEGORIES, type Tool } from "@/lib/tools";
import { slugify } from "@/lib/utils";

type Draft = {
  id?: string;
  name: string;
  slug: string;
  category: string;
  description: string;
  use_case: string;
  website_url: string;
  affiliate_url: string;
  pricing: string;
  rating: string;
  logo_url: string;
  is_public: boolean;
  sort: number;
};

const EMPTY: Draft = {
  name: "",
  slug: "",
  category: TOOL_CATEGORIES[0],
  description: "",
  use_case: "",
  website_url: "",
  affiliate_url: "",
  pricing: "",
  rating: "",
  logo_url: "",
  is_public: true,
  sort: 0,
};

function toDraft(tool: Tool): Draft {
  return {
    id: tool.id,
    name: tool.name,
    slug: tool.slug,
    category: tool.category,
    description: tool.description ?? "",
    use_case: tool.use_case ?? "",
    website_url: tool.website_url,
    affiliate_url: tool.affiliate_url ?? "",
    pricing: tool.pricing ?? "",
    rating: tool.rating ? String(tool.rating) : "",
    logo_url: tool.logo_url ?? "",
    is_public: tool.is_public,
    sort: tool.sort,
  };
}

const isUrl = (value: string) => /^https?:\/\/\S+$/.test(value.trim());

export function ToolManager({ tools }: { tools: Tool[] }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const categories = Array.from(new Set([...TOOL_CATEGORIES, ...tools.map((t) => t.category)]));

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!draft) return;
    setError(null);
    if (!draft.name.trim()) return setError("Bitte einen Namen eingeben.");
    if (!isUrl(draft.website_url)) return setError("Website muss mit https:// beginnen.");
    if (draft.affiliate_url.trim() && !isUrl(draft.affiliate_url)) return setError("Affiliate-Link muss mit https:// beginnen.");
    if (draft.logo_url.trim() && !isUrl(draft.logo_url)) return setError("Logo muss ein Link (https://…) sein.");
    setBusy(true);
    const row = {
      name: draft.name.trim(),
      slug: slugify(draft.slug || draft.name),
      category: draft.category.trim() || "Sonstiges",
      description: draft.description.trim() || null,
      use_case: draft.use_case.trim() || null,
      website_url: draft.website_url.trim(),
      affiliate_url: draft.affiliate_url.trim() || null,
      pricing: draft.pricing.trim() || null,
      rating: draft.rating ? Number(draft.rating) : null,
      logo_url: draft.logo_url.trim() || null,
      is_public: draft.is_public,
      sort: draft.sort,
      updated_at: new Date().toISOString(),
    };
    const supabase = createClient();
    const { error: saveError } = draft.id
      ? await supabase.from("tools").update(row).eq("id", draft.id)
      : await supabase.from("tools").insert(row);
    setBusy(false);
    if (saveError) {
      return setError(saveError.code === "23505" ? "Diese Adresse (Slug) gibt es schon." : saveError.message);
    }
    setDraft(null);
    setMessage("Gespeichert.");
    router.refresh();
  }

  async function remove(tool: Tool) {
    if (!confirm(`„${tool.name}“ aus dem Stack löschen?`)) return;
    await createClient().from("tools").delete().eq("id", tool.id);
    router.refresh();
  }

  async function move(tool: Tool, direction: -1 | 1) {
    const siblings = tools.filter((t) => t.category === tool.category);
    const index = siblings.findIndex((t) => t.id === tool.id);
    const other = siblings[index + direction];
    if (!other) return;
    const supabase = createClient();
    // Reihenfolge neu durchnummerieren und die beiden tauschen
    const reordered = [...siblings];
    [reordered[index], reordered[index + direction]] = [reordered[index + direction], reordered[index]];
    await Promise.all(reordered.map((t, i) => supabase.from("tools").update({ sort: i }).eq("id", t.id)));
    router.refresh();
  }

  async function importStarter() {
    setBusy(true);
    setError(null);
    const existing = new Set(tools.map((t) => t.slug));
    const rows = STARTER_TOOLS.filter((t) => !existing.has(t.slug)).map((t, i) => ({ ...t, is_public: false, sort: i }));
    if (!rows.length) {
      setBusy(false);
      return setMessage("Alle Startwerkzeuge sind schon vorhanden.");
    }
    const { error: insertError } = await createClient().from("tools").insert(rows);
    setBusy(false);
    if (insertError) return setError(insertError.message);
    setMessage(`${rows.length} Werkzeuge übernommen – noch privat. Bitte prüfen, ergänzen und auf „öffentlich“ stellen.`);
    router.refresh();
  }

  const field = (key: keyof Draft, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="flex flex-col gap-1 text-sm">
      {label}
      <input
        value={String(draft?.[key] ?? "")}
        onChange={(e) => draft && setDraft({ ...draft, [key]: e.target.value })}
        className="input"
        {...props}
      />
    </label>
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setDraft({ ...EMPTY })} className="btn btn-gradient" disabled={busy}>
          <Plus className="h-4 w-4" /> Werkzeug hinzufügen
        </button>
        <button type="button" onClick={importStarter} className="btn btn-glass" disabled={busy}>
          Startliste übernehmen ({STARTER_TOOLS.length})
        </button>
      </div>
      {message && <p className="text-sm text-success">{message}</p>}

      {draft && (
        <form onSubmit={save} className="glass grid gap-4 rounded-[24px] p-5 md:grid-cols-2">
          <h2 className="text-lg font-semibold md:col-span-2">{draft.id ? `„${draft.name}“ bearbeiten` : "Neues Werkzeug"}</h2>
          {field("name", "Name *", { required: true })}
          <label className="flex flex-col gap-1 text-sm">
            Kategorie
            <input
              value={draft.category}
              onChange={(e) => setDraft({ ...draft, category: e.target.value })}
              list="tool-categories"
              className="input"
            />
            <datalist id="tool-categories">
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </label>
          {field("website_url", "Website *", { placeholder: "https://…", inputMode: "url", required: true })}
          {field("affiliate_url", "Affiliate-Link (optional – wird als Anzeige gekennzeichnet)", {
            placeholder: "https://…?ref=…",
            inputMode: "url",
          })}
          <label className="flex flex-col gap-1 text-sm md:col-span-2">
            Kurzbeschreibung
            <textarea
              value={draft.description}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              rows={2}
              className="input"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm md:col-span-2">
            Wofür ich es nutze
            <textarea
              value={draft.use_case}
              onChange={(e) => setDraft({ ...draft, use_case: e.target.value })}
              rows={2}
              placeholder="z. B. Produktfotos für Shops, Storyboards, Musik für Reels …"
              className="input"
            />
          </label>
          {field("pricing", "Preis", { placeholder: "z. B. ab 10 $/Monat, kostenlos testbar" })}
          <label className="flex flex-col gap-1 text-sm">
            Bewertung
            <select value={draft.rating} onChange={(e) => setDraft({ ...draft, rating: e.target.value })} className="input">
              <option value="">keine</option>
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  {"★".repeat(n)}
                </option>
              ))}
            </select>
          </label>
          {field("logo_url", "Logo (Link, optional)", { placeholder: "https://…/logo.png", inputMode: "url" })}
          {field("slug", "Adresse (Slug)", { placeholder: slugify(draft.name || "werkzeug") })}
          <label className="flex items-center gap-2 text-sm md:col-span-2">
            <input type="checkbox" checked={draft.is_public} onChange={(e) => setDraft({ ...draft, is_public: e.target.checked })} />
            Öffentlich auf /stack zeigen
          </label>
          {error && <p className="rounded-lg border border-danger/40 p-3 text-sm text-danger md:col-span-2">{error}</p>}
          <div className="flex gap-2 md:col-span-2">
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? "Speichert …" : "Speichern"}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setDraft(null)} disabled={busy}>
              Abbrechen
            </button>
          </div>
        </form>
      )}
      {!draft && error && <p className="rounded-lg border border-danger/40 p-3 text-sm text-danger">{error}</p>}

      {tools.length > 0 && (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line">
          {tools.map((tool) => (
            <li key={tool.id} className="flex flex-wrap items-center gap-3 p-3 text-sm">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{tool.name}</span>
                  <span className="chip !px-2 !py-0 text-[10px]">{tool.category}</span>
                  {!tool.is_public && <span className="chip !px-2 !py-0 text-[10px]">privat</span>}
                  {tool.affiliate_url && <span className="chip !px-2 !py-0 text-[10px]">Affiliate</span>}
                  <StarRating value={tool.rating} />
                </div>
                <div className="text-xs text-muted">
                  {tool.clicks} Klicks · {tool.website_url}
                </div>
              </div>
              <div className="flex gap-1">
                <button type="button" onClick={() => move(tool, -1)} className="btn btn-glass !p-2" title="Nach oben">
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => move(tool, 1)} className="btn btn-glass !p-2" title="Nach unten">
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => setDraft(toDraft(tool))} className="btn btn-glass !p-2" title="Bearbeiten">
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => remove(tool)} className="btn btn-danger !p-2" title="Löschen">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
