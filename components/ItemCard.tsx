import Link from "next/link";
import { CopyButton } from "@/components/CopyButton";
import { ItemPreview } from "@/components/ItemPreview";
import { TypeBadge } from "@/components/TypeBadge";
import type { Item } from "@/lib/types";

export function ItemCard({ item, newTab = false }: { item: Item; newTab?: boolean }) {
  const href = `/eintrag/${item.slug}`;
  const linkProps = newTab ? { target: "_blank", rel: "noopener" } : {};

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface transition hover:border-accent/60">
      <Link href={href} {...linkProps} className="block aspect-[4/3] overflow-hidden bg-surface-2">
        <ItemPreview item={item} className="transition duration-300 group-hover:scale-[1.02]" />
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-center justify-between gap-2">
          <TypeBadge type={item.type} />
          {item.model && <span className="truncate text-xs text-muted">{item.model}</span>}
        </div>
        <h3 className="text-base font-semibold leading-snug">
          <Link href={href} {...linkProps} className="hover:text-accent">
            {item.title}
          </Link>
        </h3>
        {item.prompt && (
          <p className="line-clamp-3 font-mono text-xs leading-relaxed text-muted">{item.prompt}</p>
        )}
        <div className="mt-auto flex items-center justify-between gap-2 pt-2">
          <div className="flex min-w-0 flex-wrap gap-1">
            {item.tags.slice(0, 3).map((tag) => (
              <span key={tag} className="truncate rounded bg-surface-2 px-1.5 py-0.5 text-[11px] text-muted">
                #{tag}
              </span>
            ))}
          </div>
          {item.prompt && <CopyButton text={item.prompt} label="Prompt kopieren" />}
        </div>
      </div>
    </article>
  );
}

export function ItemGrid({ items, newTab = false }: { items: Item[]; newTab?: boolean }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => (
        <ItemCard key={item.id} item={item} newTab={newTab} />
      ))}
    </div>
  );
}
