import { headers } from "next/headers";
import { EmbedSnippet } from "@/components/admin/EmbedSnippet";
import { listTags } from "@/lib/items";
import { createClient } from "@/lib/supabase/server";

export default async function EmbedPage() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const origin = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || `${proto}://${host}`;
  const tags = await listTags(await createClient(), true);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold">In deine Websites einbinden</h1>
        <p className="text-sm text-muted">
          Wähle aus, was angezeigt werden soll, und kopiere den Schnipsel in deine andere Website (z. B. in ein
          HTML-Element in WordPress, Webflow oder direkt in den Code). Es erscheinen nur öffentliche Einträge.
        </p>
      </div>
      <EmbedSnippet origin={origin} tags={tags.map((t) => t.tag)} />
    </div>
  );
}
