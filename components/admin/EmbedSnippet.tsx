"use client";

import { useState } from "react";
import { CopyButton } from "@/components/CopyButton";
import { ITEM_TYPES, TYPE_LABELS } from "@/lib/types";

export function EmbedSnippet({
  origin,
  tags,
  collections = [],
}: {
  origin: string;
  tags: string[];
  collections?: { slug: string; name: string }[];
}) {
  const [collection, setCollection] = useState("");
  const [type, setType] = useState("");
  const [tag, setTag] = useState("");
  const [limit, setLimit] = useState("12");
  const [theme, setTheme] = useState("auto");
  const [featured, setFeatured] = useState(false);

  const attrs = [
    collection && `data-collection="${collection}"`,
    type && `data-type="${type}"`,
    tag && `data-tag="${tag}"`,
    limit && `data-limit="${limit}"`,
    featured && `data-featured="1"`,
    theme !== "auto" && `data-theme="${theme}"`,
  ].filter(Boolean);
  const snippet = `<script src="${origin}/embed.js" ${attrs.join(" ")}></script>`;

  const query = new URLSearchParams();
  if (collection) query.set("collection", collection);
  if (type) query.set("type", type);
  if (tag) query.set("tag", tag);
  if (featured) query.set("featured", "1");
  query.set("limit", limit || "12");
  const apiUrl = `${origin}/api/v1/items?${query.toString()}`;
  const previewQuery = new URLSearchParams(query);
  if (theme !== "auto") previewQuery.set("theme", theme);

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <label className="flex flex-col gap-1 text-sm">
          Sammlung
          <select value={collection} onChange={(e) => setCollection(e.target.value)} className="input">
            <option value="">Alle</option>
            {collections.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Art
          <select value={type} onChange={(e) => setType(e.target.value)} className="input">
            <option value="">Alle</option>
            {ITEM_TYPES.map((t) => (
              <option key={t} value={t}>
                {TYPE_LABELS[t].plural}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Tag
          <select value={tag} onChange={(e) => setTag(e.target.value)} className="input">
            <option value="">Alle</option>
            {tags.map((t) => (
              <option key={t} value={t}>
                #{t}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Anzahl
          <input
            type="number"
            min={1}
            max={100}
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
            className="input"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Farbschema
          <select value={theme} onChange={(e) => setTheme(e.target.value)} className="input">
            <option value="auto">Automatisch</option>
            <option value="light">Hell</option>
            <option value="dark">Dunkel</option>
          </select>
        </label>
        <label className="flex items-end gap-2 pb-3 text-sm">
          <input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} />
          Nur Favoriten
        </label>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">1. Script-Schnipsel (in jede Website einfügen)</h2>
          <CopyButton text={snippet} />
        </div>
        <pre className="glass overflow-x-auto rounded-2xl p-4 font-mono text-xs">{snippet}</pre>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">2. JSON-API (für eigene Darstellung)</h2>
          <CopyButton text={apiUrl} />
        </div>
        <pre className="glass overflow-x-auto rounded-2xl p-4 font-mono text-xs">{apiUrl}</pre>
        <p className="text-xs text-muted">
          Ohne Schlüssel nur öffentliche Einträge. Mit Header{" "}
          <code className="font-mono">Authorization: Bearer mh_…</code> (Einstellungen → API-Schlüssel) auch private.
          Neue Einträge: <code className="font-mono">POST {origin}/api/v1/items</code> mit Schreib-Schlüssel.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <h2 className="font-semibold">Vorschau</h2>
        <iframe
          key={previewQuery.toString()}
          src={`/embed?${previewQuery.toString()}`}
          title="Vorschau"
          className="h-[560px] w-full rounded-2xl border border-line"
        />
      </div>
    </div>
  );
}
