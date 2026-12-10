import { Brain, Sparkles } from "lucide-react";
import Link from "next/link";
import { FilterChips, Pagination } from "@/components/hub/FilterChips";
import { IntroVideo } from "@/components/hub/IntroVideo";
import { ActivityPanel, ProfilePanel, StatsPanel } from "@/components/hub/SidePanels";
import { ItemGrid } from "@/components/ItemCard";
import { Landing } from "@/components/landing/Landing";
import { aiAvailable, embedQuery, toVector } from "@/lib/ai";
import { introPoster, introVideoSource } from "@/lib/intro-video";
import { countByType, getProfile, listItems, listTags, recentActivity, semanticSearch } from "@/lib/items";
import { buildQuery, first, type RawSearchParams } from "@/lib/search-params";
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
  // „Nach Bedeutung“: findet auch Einträge, die andere Wörter benutzen
  const wantsSemantic = Boolean(q && first(sp.modus) === "bedeutung" && aiAvailable());

  const { supabase, isAdmin, userId } = await getSessionInfo();

  // Ohne Anmeldung: nur die Startseite mit Video und ausgewählten (öffentlichen) Bildern
  if (!userId) {
    const [profile, publicItems] = await Promise.all([
      getProfile(supabase),
      listItems(supabase, { publicOnly: true, limit: 60 }),
    ]);
    const ordered = [...publicItems.items].sort((a, b) => Number(b.is_featured) - Number(a.is_featured));
    return <Landing profile={profile} items={ordered.slice(0, 24)} />;
  }
  const loadItems = async (): Promise<{
    result: Awaited<ReturnType<typeof listItems>>;
    mode: "semantic" | "fallback" | "text";
  }> => {
    if (wantsSemantic && q) {
      try {
        const found = await semanticSearch(supabase, toVector(await embedQuery(q.slice(0, 200))), 48);
        const filtered = found.filter((item) => (!type || item.type === type) && (!tag || item.tags.includes(tag)));
        return { result: { items: filtered, total: filtered.length, limit: 48, offset: 0 }, mode: "semantic" };
      } catch (error) {
        // KI nicht erreichbar → normale Wortsuche
        console.error("Suche nach Bedeutung fehlgeschlagen:", (error as Error).message);
        const result = await listItems(supabase, { type, tag, q, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE, publicOnly: !isAdmin });
        return { result, mode: "fallback" };
      }
    }
    const result = await listItems(supabase, { type, tag, q, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE, publicOnly: !isAdmin });
    return { result, mode: "text" };
  };
  const [{ result, mode }, tags, profile, activity, counts] = await Promise.all([
    loadItems(),
    listTags(supabase, !isAdmin),
    getProfile(supabase),
    isAdmin ? recentActivity(supabase) : Promise.resolve([]),
    countByType(supabase, !isAdmin),
  ]);
  const totalPages = Math.max(1, Math.ceil(result.total / PAGE_SIZE));
  const semantic = mode === "semantic";
  const semanticFailed = mode === "fallback";
  const heading = q ? `Suche: „${q}“` : type ? TYPE_LABELS[type].plural : "Galerie";
  const showModeSwitch = Boolean(q && aiAvailable());

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex min-w-0 flex-col gap-6">
        <div>
          <p className="text-sm text-muted">{isAdmin ? "Dein Workspace" : "Persönliche Bibliothek"}</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">{heading}</h1>
          <p className="mt-1 text-sm text-muted">
            {result.total} {result.total === 1 ? "Eintrag" : "Einträge"}
            {tag && <> mit #{tag}</>}
            {semantic && " · nach Bedeutung sortiert"}
            {semanticFailed && " · Suche nach Bedeutung gerade nicht verfügbar, daher Wortsuche"}
          </p>
          {showModeSwitch && (
            <div className="mt-3 flex flex-wrap gap-2">
              <Link
                href={`/${buildQuery({ type, tag, q }, {})}`}
                className={`chip !px-3 !py-1 text-xs ${!wantsSemantic ? "chip-outline-active" : ""}`}
              >
                Nach Wörtern
              </Link>
              <Link
                href={`/${buildQuery({ type, tag, q }, { modus: "bedeutung" })}`}
                className={`chip !px-3 !py-1 text-xs ${wantsSemantic ? "chip-outline-active" : ""}`}
              >
                <Brain className="h-3.5 w-3.5" /> Nach Bedeutung
              </Link>
            </div>
          )}
        </div>
        <FilterChips basePath="/" type={type} tag={tag} q={q} tags={tags} />
        {result.items.length > 0 ? (
          <ItemGrid items={result.items} isAdmin={isAdmin} />
        ) : (
          <div className="glass flex flex-col items-center gap-3 rounded-[24px] px-6 py-16 text-center">
            <Sparkles className="h-8 w-8 text-accent" />
            <p className="text-lg font-semibold">{q || tag || type ? "Nichts gefunden" : "Noch keine Einträge"}</p>
            <p className="max-w-sm text-sm text-muted">
              {isAdmin
                ? "Lege oben rechts mit „Neuer Beitrag“ deinen ersten Prompt, dein erstes Bild oder Video an."
                : "Schau bald wieder vorbei."}
            </p>
          </div>
        )}
        {!semantic && <Pagination basePath="/" base={{ type, tag, q }} page={page} totalPages={totalPages} />}
      </div>

      {/* Handy: erst die Galerie, darunter Aktivität; das Intro-Video nur auf großen Bildschirmen */}
      <div className="flex min-w-0 flex-col gap-6">
        {isAdmin && introVideoSource(profile) && (
          <div className="glass hidden rounded-[24px] p-1.5 xl:block">
            <IntroVideo
              profile={profile}
              variant="compact"
              poster={introPoster(profile)}
            />
          </div>
        )}
        {isAdmin ? <ActivityPanel items={activity} /> : <ProfilePanel profile={profile} />}
        <div className="hidden xl:block">
          <StatsPanel counts={counts} />
        </div>
      </div>
    </div>
  );
}
