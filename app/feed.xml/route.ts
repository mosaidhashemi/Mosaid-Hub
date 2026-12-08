import { BRAND, SITE_URL } from "@/lib/brand";
import { itemThumbUrl, videoThumbnailHd } from "@/lib/media";
import { createPublicClient } from "@/lib/supabase/public";
import { ITEM_COLUMNS, TYPE_LABELS, type Item } from "@/lib/types";

export const revalidate = 3600;

const escape = (text: string) =>
  text.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]!);

/** RSS-Feed der neuesten öffentlichen Einträge (z. B. für Feed-Reader oder Automationen). */
export async function GET() {
  const { data } = await createPublicClient()
    .from("items")
    .select(ITEM_COLUMNS)
    .eq("is_public", true)
    .order("created_at", { ascending: false })
    .limit(50);
  const items = (data ?? []) as unknown as Item[];

  const entries = items
    .map((item) => {
      const url = `${SITE_URL}/eintrag/${item.slug}`;
      const thumb = itemThumbUrl(item) ?? videoThumbnailHd(item.external_url);
      const image = thumb ? (thumb.startsWith("/") ? `${SITE_URL}${thumb}` : thumb) : null;
      const text = item.description || item.prompt || "";
      return `    <item>
      <title>${escape(item.title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <pubDate>${new Date(item.created_at).toUTCString()}</pubDate>
      <category>${escape(TYPE_LABELS[item.type].singular)}</category>
${item.tags.map((tag) => `      <category>${escape(tag)}</category>`).join("\n")}
      <description>${escape(text.slice(0, 600))}${item.ai_generated ? escape(" [KI-generiert]") : ""}</description>${
        image ? `\n      <enclosure url="${escape(image)}" type="image/jpeg" length="0" />` : ""
      }
    </item>`;
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escape(BRAND.full)}</title>
    <link>${SITE_URL}/</link>
    <description>${escape(BRAND.description)}</description>
    <language>de-de</language>
    <atom:link href="${SITE_URL}/feed.xml" rel="self" type="application/rss+xml" />
${entries}
  </channel>
</rss>`;

  return new Response(xml, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=900" },
  });
}
