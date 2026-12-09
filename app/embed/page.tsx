import type { Metadata } from "next";
import { EmbedResizer } from "@/components/EmbedResizer";
import { ItemGrid } from "@/components/ItemCard";
import { getCollectionBySlug, listItems } from "@/lib/items";
import { first, type RawSearchParams } from "@/lib/search-params";
import { createPublicClient } from "@/lib/supabase/public";
import { isItemType } from "@/lib/types";

export const metadata: Metadata = { title: "Einbettung", robots: { index: false } };

/**
 * Einbettbare Ansicht für andere Websites.
 * /embed?type=image&tag=marketing&collection=…&q=…&limit=12&featured=1&theme=auto|light|dark&id=…
 * theme=auto (Standard) folgt der Hell/Dunkel-Einstellung des Besuchers.
 */
export default async function EmbedPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const sp = await searchParams;
  const rawType = first(sp.type);
  const themeParam = first(sp.theme);
  const theme = themeParam === "light" ? "theme-light" : themeParam === "dark" ? "theme-dark" : "";
  const frameId = first(sp.id) ?? "";

  const supabase = createPublicClient();
  const collectionSlug = first(sp.collection);
  const collection = collectionSlug ? await getCollectionBySlug(supabase, collectionSlug) : null;

  const { items } = await listItems(supabase, {
    collectionId: collection?.id ?? (collectionSlug ? "00000000-0000-0000-0000-000000000000" : undefined),
    type: isItemType(rawType) ? rawType : undefined,
    tag: first(sp.tag),
    q: first(sp.q),
    featured: first(sp.featured) === "1",
    limit: Number(first(sp.limit)) || 12,
    publicOnly: true,
  });

  return (
    <div className={`${theme} min-h-screen p-3 text-text`} style={{ background: "var(--page-bg)" }}>
      {items.length > 0 ? (
        <ItemGrid items={items} newTab publicView />
      ) : (
        <p className="p-6 text-center text-sm text-muted">Keine Einträge gefunden.</p>
      )}
      <EmbedResizer frameId={frameId} />
    </div>
  );
}
