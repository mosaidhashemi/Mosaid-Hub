import type { Metadata } from "next";
import Link from "next/link";
import { ItemGrid } from "@/components/ItemCard";
import { listItems, listTags } from "@/lib/items";
import { buildQuery, first, type RawSearchParams } from "@/lib/search-params";
import { createPublicClient } from "@/lib/supabase/public";
import { isItemType, ITEM_TYPES, TYPE_LABELS } from "@/lib/types";

export const metadata: Metadata = { title: "Bibliothek" };

const PAGE_SIZE = 24;

export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const sp = await searchParams;
  const rawType = first(sp.type);
  const type = isItemType(rawType) ? rawType : undefined;
  const tag = first(sp.tag);
  const q = first(sp.q);
  const page = Math.max(1, Number(first(sp.seite)) || 1);

  const supabase = createPublicClient();
  const [result, tags] = await Promise.all([
    listItems(supabase, { type, tag, q, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE, publicOnly: true }),
    listTags(supabase),
  ]);

  const base = { type, tag, q };
  const totalPages = Math.max(1, Math.ceil(result.total / PAGE_SIZE));

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight">
          {type ? TYPE_LABELS[type].plural : "Bibliothek"}
        </h1>
        <p className="text-muted">
          {result.total} {result.total === 1 ? "Eintrag" : "Einträge"}
          {tag && <> mit #{tag}</>}
          {q && <> für „{q}“</>}
        </p>
      </div>

      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/bibliothek${buildQuery(base, { type: undefined, seite: undefined })}`}
            className={`rounded-full border px-4 py-1.5 text-sm ${!type ? "border-accent bg-accent text-accent-ink" : "border-line bg-surface text-muted hover:text-text"}`}
          >
            Alle
          </Link>
          {ITEM_TYPES.map((t) => (
            <Link
              key={t}
              href={`/bibliothek${buildQuery(base, { type: t, seite: undefined })}`}
              className={`rounded-full border px-4 py-1.5 text-sm ${type === t ? "border-accent bg-accent text-accent-ink" : "border-line bg-surface text-muted hover:text-text"}`}
            >
              {TYPE_LABELS[t].plural}
            </Link>
          ))}
        </div>

        <form action="/bibliothek" method="get" className="flex gap-2">
          {type && <input type="hidden" name="type" value={type} />}
          {tag && <input type="hidden" name="tag" value={tag} />}
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Suchen in Titeln, Prompts, Tags …"
            className="input"
          />
          <button type="submit" className="btn btn-primary">
            Suchen
          </button>
        </form>

        {tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {tag && (
              <Link
                href={`/bibliothek${buildQuery(base, { tag: undefined, seite: undefined })}`}
                className="rounded-md border border-accent px-2 py-0.5 text-xs text-accent"
              >
                #{tag} ✕
              </Link>
            )}
            {tags
              .filter((t) => t.tag !== tag)
              .slice(0, 40)
              .map((t) => (
                <Link
                  key={t.tag}
                  href={`/bibliothek${buildQuery(base, { tag: t.tag, seite: undefined })}`}
                  className="rounded-md bg-surface px-2 py-0.5 text-xs text-muted hover:text-text"
                >
                  #{t.tag} <span className="opacity-60">{t.count}</span>
                </Link>
              ))}
          </div>
        )}
      </div>

      {result.items.length > 0 ? (
        <ItemGrid items={result.items} />
      ) : (
        <p className="rounded-2xl border border-dashed border-line p-10 text-center text-muted">
          Keine Einträge gefunden.
        </p>
      )}

      {totalPages > 1 && (
        <nav className="flex items-center justify-center gap-3 text-sm">
          {page > 1 && (
            <Link href={`/bibliothek${buildQuery(base, { seite: String(page - 1) })}`} className="btn btn-ghost">
              ← Zurück
            </Link>
          )}
          <span className="text-muted">
            Seite {page} von {totalPages}
          </span>
          {page < totalPages && (
            <Link href={`/bibliothek${buildQuery(base, { seite: String(page + 1) })}`} className="btn btn-ghost">
              Weiter →
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
