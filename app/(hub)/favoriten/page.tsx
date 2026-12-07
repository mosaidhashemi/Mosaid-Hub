import type { Metadata } from "next";
import { Star } from "lucide-react";
import { ItemGrid } from "@/components/ItemCard";
import { listItems } from "@/lib/items";
import { getSessionInfo } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Favoriten" };

export default async function FavoritesPage() {
  const { supabase, isAdmin } = await getSessionInfo();
  const { items, total } = await listItems(supabase, { featured: true, limit: 100, publicOnly: !isAdmin });
  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-sm text-muted">Ausgewählt</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">Favoriten</h1>
        <p className="mt-1 text-sm text-muted">{total} Einträge</p>
      </div>
      {items.length > 0 ? (
        <ItemGrid items={items} isAdmin={isAdmin} />
      ) : (
        <div className="glass flex flex-col items-center gap-3 rounded-[24px] px-6 py-16 text-center">
          <Star className="h-8 w-8 text-amber-300" />
          <p className="text-muted">
            {isAdmin ? "Markiere Einträge mit dem Stern, um sie hier zu sammeln." : "Noch keine Favoriten."}
          </p>
        </div>
      )}
    </div>
  );
}
