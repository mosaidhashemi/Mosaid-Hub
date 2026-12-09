import type { Metadata } from "next";
import { CreatorBoard } from "@/components/creator/CreatorBoard";
import { isCreatorKind, listCreators, listNiches } from "@/lib/creators";
import { MEDIA_BUCKET } from "@/lib/env";
import { first, type RawSearchParams } from "@/lib/search-params";
import { getSessionInfo } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Stimmen & Creator", robots: { index: false } };

export default async function CreatorPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const art = first((await searchParams).art);
  const { supabase } = await getSessionInfo();
  const [niches, creators] = await Promise.all([listNiches(supabase), listCreators(supabase)]);

  // Stimmproben: signierte Links (6 Stunden gültig) für den Player
  const paths = creators.map((c) => c.audio_path).filter((p): p is string => Boolean(p));
  const audioUrls: Record<string, string> = {};
  if (paths.length) {
    const { data } = await supabase.storage.from(MEDIA_BUCKET).createSignedUrls(paths, 6 * 3600);
    for (const entry of data ?? []) if (entry.path && entry.signedUrl) audioUrls[entry.path] = entry.signedUrl;
  }

  return <CreatorBoard niches={niches} creators={creators} audioUrls={audioUrls} kind={isCreatorKind(art) ? art : null} />;
}
