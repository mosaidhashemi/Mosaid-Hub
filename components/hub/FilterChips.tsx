import Link from "next/link";
import { buildQuery } from "@/lib/search-params";
import { ITEM_TYPES, TYPE_LABELS, type ItemType } from "@/lib/types";

export function FilterChips({
  basePath,
  type,
  tag,
  q,
  tags,
}: {
  basePath: string;
  type?: ItemType;
  tag?: string;
  q?: string;
  tags: { tag: string; count: number }[];
}) {
  const base = { type, tag, q };
  const topTags = tags.filter((t) => t.tag !== tag).slice(0, 8);
  return (
    <div className="scroll-thin flex items-center gap-2 overflow-x-auto pb-1">
      <Link href={`${basePath}${buildQuery(base, { type: undefined, tag: undefined, seite: undefined })}`} className={`chip ${!type && !tag ? "chip-active" : ""}`}>
        Alle
      </Link>
      {ITEM_TYPES.map((t) => (
        <Link
          key={t}
          href={`${basePath}${buildQuery(base, { type: type === t ? undefined : t, seite: undefined })}`}
          className={`chip ${type === t ? "chip-active" : ""}`}
        >
          {TYPE_LABELS[t].plural}
        </Link>
      ))}
      {(topTags.length > 0 || tag) && <span className="mx-1 h-6 w-px shrink-0 bg-line" />}
      {tag && (
        <Link href={`${basePath}${buildQuery(base, { tag: undefined, seite: undefined })}`} className="chip chip-active">
          #{tag} ✕
        </Link>
      )}
      {topTags.map((t) => (
        <Link key={t.tag} href={`${basePath}${buildQuery(base, { tag: t.tag, seite: undefined })}`} className="chip">
          {t.tag}
        </Link>
      ))}
    </div>
  );
}

export function Pagination({
  basePath,
  base,
  page,
  totalPages,
}: {
  basePath: string;
  base: Record<string, string | undefined>;
  page: number;
  totalPages: number;
}) {
  if (totalPages <= 1) return null;
  return (
    <nav className="flex items-center justify-center gap-3 text-sm">
      {page > 1 && (
        <Link href={`${basePath}${buildQuery(base, { seite: String(page - 1) })}`} className="btn btn-glass">
          ← Zurück
        </Link>
      )}
      <span className="text-muted">
        Seite {page} von {totalPages}
      </span>
      {page < totalPages && (
        <Link href={`${basePath}${buildQuery(base, { seite: String(page + 1) })}`} className="btn btn-glass">
          Weiter →
        </Link>
      )}
    </nav>
  );
}
