import type { SupabaseClient } from "@supabase/supabase-js";
import {
  ITEM_COLUMNS,
  ITEM_TYPES,
  type Collection,
  type CollectionWithItems,
  type Item,
  type ItemType,
  type Profile,
} from "@/lib/types";

export type ItemQuery = {
  type?: ItemType;
  tag?: string;
  q?: string;
  limit?: number;
  offset?: number;
  featured?: boolean;
  publicOnly?: boolean;
  collectionId?: string;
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

  const columns = query.collectionId
    ? `${ITEM_COLUMNS},collection_items!inner(collection_id)`
    : ITEM_COLUMNS;

  let request = supabase
    .from("items")
    .select(columns, { count: "exact" })
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (query.publicOnly) request = request.eq("is_public", true);
  if (query.type) request = request.eq("type", query.type);
  if (query.tag) request = request.contains("tags", [query.tag.toLowerCase()]);
  if (query.featured) request = request.eq("is_featured", true);
  if (query.collectionId) request = request.eq("collection_items.collection_id", query.collectionId);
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
  return {
    ...profile,
    links: Array.isArray(profile.links) ? profile.links : [],
    legal: profile.legal && typeof profile.legal === "object" ? profile.legal : {},
  };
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

/** Wurzel und alle Varianten (Remix-Baum) eines Eintrags. */
export async function getFamily(supabase: SupabaseClient, id: string) {
  const { data, error } = await supabase.rpc("item_family", { p_id: id }).select(ITEM_COLUMNS);
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as Item[];
}

const COLLECTION_COLUMNS = "id,name,slug,description,is_public,created_at,updated_at";

type CollectionRow = Collection & { collection_items: { added_at: string; items: Item | null }[] };

function withItems(row: CollectionRow): CollectionWithItems {
  const { collection_items, ...collection } = row;
  const items = (collection_items ?? [])
    .filter((ci) => ci.items)
    .sort((a, b) => b.added_at.localeCompare(a.added_at))
    .map((ci) => ci.items as Item);
  return { ...collection, items };
}

export async function listCollections(supabase: SupabaseClient): Promise<CollectionWithItems[]> {
  const { data, error } = await supabase
    .from("collections")
    .select(`${COLLECTION_COLUMNS},collection_items(added_at,items(${ITEM_COLUMNS}))`)
    .order("updated_at", { ascending: false });
  if (error) throw new Error(error.message);
  return ((data ?? []) as unknown as CollectionRow[]).map(withItems);
}

export async function getCollectionBySlug(supabase: SupabaseClient, slug: string) {
  const { data, error } = await supabase
    .from("collections")
    .select(COLLECTION_COLUMNS)
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data as Collection | null;
}

export async function listCollectionsBasic(supabase: SupabaseClient) {
  const { data, error } = await supabase
    .from("collections")
    .select(COLLECTION_COLUMNS)
    .order("name", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as Collection[];
}

export async function getItemCollectionIds(supabase: SupabaseClient, itemId: string) {
  const { data, error } = await supabase
    .from("collection_items")
    .select("collection_id")
    .eq("item_id", itemId);
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => row.collection_id as string);
}

/** Zuletzt erstellte/geänderte Einträge (für „Deine Aktivität“). */
export async function recentActivity(supabase: SupabaseClient, limit = 8) {
  const { data, error } = await supabase
    .from("items")
    .select(ITEM_COLUMNS)
    .order("updated_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as Item[];
}

/** Anzahl Einträge je Art (für die Übersicht). */
export async function countByType(supabase: SupabaseClient, publicOnly: boolean) {
  const results = await Promise.all(
    ITEM_TYPES.map(async (type) => {
      let request = supabase.from("items").select("id", { count: "exact", head: true }).eq("type", type);
      if (publicOnly) request = request.eq("is_public", true);
      const { count } = await request;
      return [type, count ?? 0] as const;
    }),
  );
  return Object.fromEntries(results) as Record<ItemType, number>;
}

/** Einträge in genau der Reihenfolge der IDs (nur sichtbare laut RLS). */
export async function getItemsByIds(supabase: SupabaseClient, ids: string[]) {
  if (!ids.length) return [];
  const { data, error } = await supabase.from("items").select(ITEM_COLUMNS).in("id", ids);
  if (error) throw new Error(error.message);
  const byId = new Map(((data ?? []) as unknown as Item[]).map((item) => [item.id, item]));
  return ids.map((id) => byId.get(id)).filter((item): item is Item => Boolean(item));
}

/** Suche nach Bedeutung: Einträge, deren Embedding dem Suchtext am nächsten ist. */
export async function semanticSearch(supabase: SupabaseClient, embedding: string, limit = 24, minSimilarity = 0.2) {
  const { data, error } = await supabase.rpc("match_items", { query_embedding: embedding, match_count: limit });
  if (error) throw new Error(error.message);
  const matches = ((data ?? []) as { id: string; similarity: number }[]).filter((m) => m.similarity >= minSimilarity);
  return getItemsByIds(
    supabase,
    matches.map((m) => m.id),
  );
}

/** Ähnliche Einträge zu einem Eintrag (leer, solange kein Embedding berechnet ist). */
export async function similarItems(supabase: SupabaseClient, id: string, limit = 6) {
  const { data, error } = await supabase.rpc("similar_items", { p_id: id, match_count: limit });
  if (error) return [];
  const matches = ((data ?? []) as { id: string; similarity: number }[]).filter((m) => m.similarity >= 0.3);
  return getItemsByIds(
    supabase,
    matches.map((m) => m.id),
  );
}
