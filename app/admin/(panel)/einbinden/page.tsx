import { EmbedSnippet } from "@/components/admin/EmbedSnippet";
import { listCollectionsBasic, listTags } from "@/lib/items";
import { getOrigin } from "@/lib/origin";
import { createClient } from "@/lib/supabase/server";

export default async function EmbedPage() {
  const origin = await getOrigin();
  const supabase = await createClient();
  const [tags, collections] = await Promise.all([listTags(supabase, true), listCollectionsBasic(supabase)]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold">In deine Websites einbinden</h1>
        <p className="text-sm text-muted">
          Wähle aus, was angezeigt werden soll, und kopiere den Schnipsel in deine andere Website (z. B. in ein
          HTML-Element in WordPress, Webflow oder direkt in den Code). Es erscheinen nur öffentliche Einträge.
        </p>
      </div>
      <EmbedSnippet
        origin={origin}
        tags={tags.map((t) => t.tag)}
        collections={collections.filter((c) => c.is_public).map((c) => ({ slug: c.slug, name: c.name }))}
      />
    </div>
  );
}
