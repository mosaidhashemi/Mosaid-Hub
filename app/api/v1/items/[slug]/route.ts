import type { NextRequest } from "next/server";
import { ApiError, authenticate, CORS_HEADERS, json, rpc, serializeItem, siteOrigin } from "@/lib/api";
import { getItemBySlug } from "@/lib/items";
import { createAdminClient } from "@/lib/supabase/admin";
import { createPublicClient } from "@/lib/supabase/public";
import type { Item } from "@/lib/types";

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

/** GET /api/v1/items/{slug} – einzelner Eintrag (mit Schlüssel auch private) */
export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const auth = await authenticate(request);
  if (auth.kind === "error") return auth.response;

  try {
    const isKey = auth.kind === "key";
    const item = isKey
      ? await rpc<Item | null>("api_item", { p_key: auth.token, p_slug: slug })
      : await getItemBySlug(createPublicClient(), slug);
    if (!item || (!item.is_public && !isKey)) return json({ error: "Nicht gefunden." }, { status: 404 });
    return json(
      { item: await serializeItem(item, siteOrigin(request), isKey ? (createAdminClient() ?? undefined) : undefined) },
      { headers: { "Cache-Control": isKey ? "no-store" : "public, max-age=30" } },
    );
  } catch (error) {
    return json({ error: (error as Error).message }, { status: error instanceof ApiError ? error.status : 500 });
  }
}
