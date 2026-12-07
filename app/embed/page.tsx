import type { Metadata } from "next";
import { EmbedResizer } from "@/components/EmbedResizer";
import { ItemGrid } from "@/components/ItemCard";
import { listItems } from "@/lib/items";
import { first, type RawSearchParams } from "@/lib/search-params";
import { createPublicClient } from "@/lib/supabase/public";
import { isItemType } from "@/lib/types";

export const metadata: Metadata = { title: "Einbettung", robots: { index: false } };

/**
 * Einbettbare Ansicht für andere Websites.
 * /embed?type=image&tag=marketing&q=…&limit=12&featured=1&theme=light&id=…
 */
export default async function EmbedPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const sp = await searchParams;
  const rawType = first(sp.type);
  const theme = first(sp.theme) === "light" ? "theme-light" : "";
  const frameId = first(sp.id) ?? "";

  const { items } = await listItems(createPublicClient(), {
    type: isItemType(rawType) ? rawType : undefined,
    tag: first(sp.tag),
    q: first(sp.q),
    featured: first(sp.featured) === "1",
    limit: Number(first(sp.limit)) || 12,
    publicOnly: true,
  });

  return (
    <div className={`${theme} min-h-full bg-bg p-3 text-text`}>
      {items.length > 0 ? (
        <ItemGrid items={items} newTab />
      ) : (
        <p className="p-6 text-center text-sm text-muted">Keine Einträge gefunden.</p>
      )}
      <EmbedResizer frameId={frameId} />
    </div>
  );
}
