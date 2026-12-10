import Link from "next/link";
import { AdminItemActions } from "@/components/admin/AdminItemActions";
import { BulkCheckbox, BulkSelectProvider } from "@/components/admin/BulkSelect";
import { ItemPreview } from "@/components/ItemPreview";
import { TypeBadge } from "@/components/TypeBadge";
import { listItems } from "@/lib/items";
import { buildQuery, first, type RawSearchParams } from "@/lib/search-params";
import { createClient } from "@/lib/supabase/server";
import { isItemType, ITEM_TYPES, TYPE_LABELS } from "@/lib/types";
import { formatDate } from "@/lib/utils";

const PAGE_SIZE = 50;

export default async function AdminItemsPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const sp = await searchParams;
  const rawType = first(sp.type);
  const type = isItemType(rawType) ? rawType : undefined;
  const q = first(sp.q);
  const page = Math.max(1, Number(first(sp.seite)) || 1);

  const supabase = await createClient();
  const result = await listItems(supabase, { type, q, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE });
  const totalPages = Math.max(1, Math.ceil(result.total / PAGE_SIZE));
  const base = { type, q };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Einträge</h1>
          <p className="text-sm text-muted">{result.total} insgesamt (öffentlich und privat)</p>
        </div>
        {/* Handy: eine wischbare Zeile statt vier Reihen Knöpfe */}
        <div className="scroll-thin -mx-4 flex w-[calc(100%+2rem)] gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:w-auto sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
          {ITEM_TYPES.map((t) => (
            <Link key={t} href={`/admin/neu?type=${t}`} className="btn btn-ghost shrink-0">
              + {TYPE_LABELS[t].singular}
            </Link>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap gap-1.5">
          <Link
            href={`/admin${buildQuery(base, { type: undefined })}`}
            className={`rounded-full border px-3 py-1 text-sm ${!type ? "border-accent text-accent" : "border-line text-muted"}`}
          >
            Alle
          </Link>
          {ITEM_TYPES.map((t) => (
            <Link
              key={t}
              href={`/admin${buildQuery(base, { type: t })}`}
              className={`rounded-full border px-3 py-1 text-sm ${type === t ? "border-accent text-accent" : "border-line text-muted"}`}
            >
              {TYPE_LABELS[t].plural}
            </Link>
          ))}
        </div>
        <form action="/admin" method="get" className="flex flex-1 gap-2">
          {type && <input type="hidden" name="type" value={type} />}
          <input type="search" name="q" defaultValue={q} placeholder="Suchen …" className="input" />
          <button className="btn btn-ghost" type="submit">
            Suchen
          </button>
        </form>
      </div>

      {result.items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line p-10 text-center text-muted">
          Noch keine Einträge.{" "}
          <Link href="/admin/neu" className="text-accent hover:underline">
            Ersten Eintrag anlegen
          </Link>
        </div>
      ) : (
        <BulkSelectProvider items={result.items.map(({ id, title, file_path, thumb_path }) => ({ id, title, file_path, thumb_path }))}>
          <ul className="flex flex-col divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
            {result.items.map((item) => (
              <li key={item.id} className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
                <BulkCheckbox id={item.id} title={item.title} />
              <Link href={`/admin/${item.id}`} className="block h-16 w-24 shrink-0 overflow-hidden rounded-lg bg-surface-2">
                  <ItemPreview item={item} />
                </Link>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <TypeBadge type={item.type} />
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${item.is_public ? "bg-success/15 text-success" : "bg-surface-2 text-muted"}`}
                    >
                      {item.is_public ? "Öffentlich" : "Privat"}
                    </span>
                    {item.is_featured && (
                      <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-medium text-accent">Highlight</span>
                    )}
                    <span className="text-xs text-muted">{formatDate(item.created_at)}</span>
                  </div>
                  <Link href={`/admin/${item.id}`} className="mt-1 block truncate font-semibold hover:text-accent">
                    {item.title}
                  </Link>
                  {item.prompt && <p className="truncate font-mono text-xs text-muted">{item.prompt}</p>}
                </div>
                <AdminItemActions item={item} />
              </li>
            ))}
          </ul>
        </BulkSelectProvider>
      )}

      {totalPages > 1 && (
        <nav className="flex items-center justify-center gap-3 text-sm">
          {page > 1 && (
            <Link href={`/admin${buildQuery(base, { seite: String(page - 1) })}`} className="btn btn-ghost">
              ← Zurück
            </Link>
          )}
          <span className="text-muted">
            Seite {page} von {totalPages}
          </span>
          {page < totalPages && (
            <Link href={`/admin${buildQuery(base, { seite: String(page + 1) })}`} className="btn btn-ghost">
              Weiter →
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
