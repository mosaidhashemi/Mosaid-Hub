import { Sparkles } from "lucide-react";
import { FilterChips, Pagination } from "@/components/hub/FilterChips";
import { ActivityPanel, ProfilePanel, StatsPanel } from "@/components/hub/SidePanels";
import { ItemGrid } from "@/components/ItemCard";
import { countByType, getProfile, listItems, listTags, recentActivity } from "@/lib/items";
import { first, type RawSearchParams } from "@/lib/search-params";
import { getSessionInfo } from "@/lib/supabase/server";
import { isItemType, TYPE_LABELS } from "@/lib/types";

const PAGE_SIZE = 24;

export default async function GalleryPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const sp = await searchParams;
  const rawType = first(sp.type);
  const type = isItemType(rawType) ? rawType : undefined;
  const tag = first(sp.tag);
  const q = first(sp.q);
  const page = Math.max(1, Number(first(sp.seite)) || 1);

  const { supabase, isAdmin } = await getSessionInfo();
  const [result, tags, profile, activity, counts] = await Promise.all([
    listItems(supabase, { type, tag, q, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE, publicOnly: !isAdmin }),
    listTags(supabase, !isAdmin),
    getProfile(supabase),
    isAdmin ? recentActivity(supabase) : Promise.resolve([]),
    countByType(supabase, !isAdmin),
  ]);
  const totalPages = Math.max(1, Math.ceil(result.total / PAGE_SIZE));
  const heading = q ? `Suche: „${q}“` : type ? TYPE_LABELS[type].plural : "Galerie";

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex min-w-0 flex-col gap-6">
        <div>
          <p className="text-sm text-muted">{isAdmin ? "Dein Workspace" : "Persönliche Bibliothek"}</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">{heading}</h1>
          <p className="mt-1 text-sm text-muted">
            {result.total} {result.total === 1 ? "Eintrag" : "Einträge"}
            {tag && <> mit #{tag}</>}
          </p>
        </div>
        <FilterChips basePath="/" type={type} tag={tag} q={q} tags={tags} />
        {result.items.length > 0 ? (
          <ItemGrid items={result.items} isAdmin={isAdmin} />
        ) : (
          <div className="glass flex flex-col items-center gap-3 rounded-[24px] px-6 py-16 text-center">
            <Sparkles className="h-8 w-8 text-cyan-300" />
            <p className="text-lg font-semibold">{q || tag || type ? "Nichts gefunden" : "Noch keine Einträge"}</p>
            <p className="max-w-sm text-sm text-muted">
              {isAdmin
                ? "Lege oben rechts mit „Neuer Beitrag“ deinen ersten Prompt, dein erstes Bild oder Video an."
                : "Schau bald wieder vorbei."}
            </p>
          </div>
        )}
        <Pagination basePath="/" base={{ type, tag, q }} page={page} totalPages={totalPages} />
      </div>

      <div className="order-first flex flex-col gap-6 xl:order-none">
        {isAdmin ? <ActivityPanel items={activity} /> : <ProfilePanel profile={profile} />}
        <div className="hidden xl:block">
          <StatsPanel counts={counts} />
        </div>
      </div>
    </div>
  );
}
