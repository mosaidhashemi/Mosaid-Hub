import { aiAvailable, embedItems, embeddingText, toVector } from "@/lib/ai";
import { getSessionInfo } from "@/lib/supabase/server";
import { ITEM_COLUMNS, type Item } from "@/lib/types";

export const maxDuration = 60;

const BATCH = 50;

/**
 * Embeddings berechnen (nur Admin).
 * Body {ids: [...]} → genau diese Einträge; ohne ids → bis zu 50 Einträge ohne Embedding.
 */
export async function POST(request: Request) {
  const { supabase, isAdmin } = await getSessionInfo();
  if (!isAdmin) return Response.json({ error: "Nur für den Admin." }, { status: 403 });
  if (!aiAvailable()) {
    return Response.json({ error: "KI ist lokal nicht eingerichtet (AI_GATEWAY_API_KEY fehlt)." }, { status: 503 });
  }

  const body = (await request.json().catch(() => ({}))) as { ids?: unknown };
  const ids = Array.isArray(body.ids) ? body.ids.filter((id): id is string => typeof id === "string").slice(0, BATCH) : null;

  let query = supabase.from("items").select(ITEM_COLUMNS).limit(BATCH);
  query = ids ? query.in("id", ids) : query.is("embedding", null).order("created_at", { ascending: false });
  const { data, error } = await query;
  if (error) return Response.json({ error: error.message }, { status: 500 });
  const items = (data ?? []) as unknown as Item[];
  if (!items.length) return Response.json({ updated: 0, remaining: 0 });

  try {
    const embeddings = await embedItems(items.map(embeddingText));
    for (const [index, item] of items.entries()) {
      const { error: updateError } = await supabase
        .from("items")
        .update({ embedding: toVector(embeddings[index]) })
        .eq("id", item.id);
      if (updateError) throw new Error(updateError.message);
    }
  } catch (err) {
    return Response.json({ error: `KI-Dienst: ${(err as Error).message}` }, { status: 502 });
  }

  const { count } = await supabase.from("items").select("id", { count: "exact", head: true }).is("embedding", null);
  return Response.json({ updated: items.length, remaining: count ?? 0 });
}
