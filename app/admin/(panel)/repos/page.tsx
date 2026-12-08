import { RepoImporter, type ImportedRepo } from "@/components/admin/RepoImporter";
import { getProfile } from "@/lib/items";
import { createClient } from "@/lib/supabase/server";

export default async function RepoImportPage() {
  const supabase = await createClient();
  const [profile, { data }] = await Promise.all([
    getProfile(supabase),
    supabase.from("items").select("id,slug,title,external_url").eq("type", "repo").order("created_at", { ascending: false }),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold">Repos von GitHub importieren</h1>
        <p className="max-w-3xl text-sm text-muted">
          Gib deinen GitHub-Namen ein, wähle die Repos aus, die im Hub erscheinen sollen, und importiere sie. Name,
          Beschreibung, Themen, Sterne und README werden übernommen. Danach kannst du jeden Eintrag wie gewohnt
          bearbeiten, z. B. mit einem Screenshot oder eigenen Notizen.
        </p>
      </div>
      <RepoImporter initialUser={profile?.github_username ?? ""} imported={(data ?? []) as ImportedRepo[]} />
    </div>
  );
}
