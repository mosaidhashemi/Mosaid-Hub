import type { Metadata } from "next";
import { LinkBoard } from "@/components/links/LinkBoard";
import { isBookmarkKind, listBookmarks, listLinkCategories } from "@/lib/bookmarks";
import { first, type RawSearchParams } from "@/lib/search-params";
import { getSessionInfo } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Wissen & Links", robots: { index: false } };

/** Erster Link in einem Text (z. B. beim Teilen vom Handy: „Titel https://…“) */
function extractUrl(...values: (string | undefined)[]) {
  for (const value of values) {
    const match = value?.match(/https?:\/\/[^\s"'<>]+/);
    if (match) return match[0];
  }
  return null;
}

export default async function LinksPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const sp = await searchParams;
  const art = first(sp.art);
  const sharedUrl = extractUrl(first(sp.neu), first(sp.url), first(sp.text), first(sp.title));
  const { supabase } = await getSessionInfo();
  const [categories, bookmarks] = await Promise.all([listLinkCategories(supabase), listBookmarks(supabase)]);
  return (
    <LinkBoard
      key={sharedUrl ?? "links"}
      categories={categories}
      bookmarks={bookmarks}
      kind={isBookmarkKind(art) ? art : null}
      sharedUrl={sharedUrl}
      startOpen={first(sp.neu) === "1"}
    />
  );
}
