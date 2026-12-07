import type { SupabaseClient } from "@supabase/supabase-js";
import { ITEM_COLUMNS, type Item, type ItemType, type Profile } from "@/lib/types";

export type ItemQuery = {
  type?: ItemType;
  tag?: string;
  q?: string;
  limit?: number;
  offset?: number;
  featured?: boolean;
  publicOnly?: boolean;
};

/** Suchbegriff → Präfix-Suche, z. B. "kat hund" → "kat:* & hund:*" */
export function toPrefixQuery(q: string): string | null {
  const words = q.toLowerCase().match(/[\p{L}\p{N}]+/gu);
  if (!words || words.length === 0) return null;
  return words
    .slice(0, 8)
    .map((w) => `${w}:*`)
    .join(" & ");
}

export async function listItems(supabase: SupabaseClient, query: ItemQuery = {}) {
  const limit = Math.min(Math.max(query.limit ?? 24, 1), 100);
  const offset = Math.max(query.offset ?? 0, 0);

  let request = supabase
    .from("items")
    .select(ITEM_COLUMNS, { count: "exact" })
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (query.publicOnly) request = request.eq("is_public", true);
  if (query.type) request = request.eq("type", query.type);
  if (query.tag) request = request.contains("tags", [query.tag.toLowerCase()]);
  if (query.featured) request = request.eq("is_featured", true);
  if (query.q) {
    const tsQuery = toPrefixQuery(query.q);
    if (tsQuery) request = request.textSearch("search", tsQuery, { config: "simple" });
  }

  const { data, error, count } = await request;
  if (error) throw new Error(error.message);
  return { items: (data ?? []) as unknown as Item[], total: count ?? 0, limit, offset };
}

export async function getItemBySlug(supabase: SupabaseClient, slug: string) {
  const { data, error } = await supabase
    .from("items")
    .select(ITEM_COLUMNS)
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data as unknown as Item | null;
}

export async function getItemById(supabase: SupabaseClient, id: string) {
  const { data, error } = await supabase
    .from("items")
    .select(ITEM_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data as unknown as Item | null;
}

export async function getProfile(supabase: SupabaseClient): Promise<Profile | null> {
  const { data, error } = await supabase.from("profile").select("*").eq("id", 1).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const profile = data as Profile;
  return { ...profile, links: Array.isArray(profile.links) ? profile.links : [] };
}

/** Alle Tags mit Häufigkeit (nur sichtbare Einträge laut RLS). */
export async function listTags(supabase: SupabaseClient, publicOnly = true) {
  let request = supabase.from("items").select("tags").limit(2000);
  if (publicOnly) request = request.eq("is_public", true);
  const { data, error } = await request;
  if (error) throw new Error(error.message);
  const counts = new Map<string, number>();
  for (const row of (data ?? []) as { tags: string[] }[]) {
    for (const tag of row.tags ?? []) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([tag, count]) => ({ tag, count }));
}
