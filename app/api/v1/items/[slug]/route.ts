import type { NextRequest } from "next/server";
import { authenticate, CORS_HEADERS, json, serializeItem, siteOrigin } from "@/lib/api";
import { getItemBySlug } from "@/lib/items";
import { createPublicClient } from "@/lib/supabase/public";

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

/** GET /api/v1/items/{slug} – einzelner Eintrag */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const auth = await authenticate(request);
  if (auth.kind === "error") return auth.response;

  const isKey = auth.kind === "key";
  try {
    const item = await getItemBySlug(isKey ? auth.admin : createPublicClient(), slug);
    if (!item || (!item.is_public && !isKey)) {
      return json({ error: "Nicht gefunden." }, { status: 404 });
    }
    return json(
      { item: await serializeItem(item, siteOrigin(request), isKey ? auth.admin : undefined) },
      { headers: { "Cache-Control": isKey ? "no-store" : "public, max-age=30" } },
    );
  } catch (error) {
    return json({ error: (error as Error).message }, { status: 500 });
  }
}
