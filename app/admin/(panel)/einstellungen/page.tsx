import { ApiKeys, type ApiKeyRow } from "@/components/admin/ApiKeys";
import { ProfileForm } from "@/components/admin/ProfileForm";
import { getProfile } from "@/lib/items";
import { createClient } from "@/lib/supabase/server";

export default async function SettingsPage() {
  const supabase = await createClient();
  const [profile, keys] = await Promise.all([
    getProfile(supabase),
    supabase
      .from("api_keys")
      .select("id,name,prefix,scope,created_at,last_used_at")
      .order("created_at", { ascending: false }),
  ]);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-10">
      <section className="flex flex-col gap-4">
        <h1 className="text-2xl font-bold">Profil & mein Video</h1>
        {profile ? <ProfileForm profile={profile} /> : <p className="text-danger">Profil nicht gefunden.</p>}
      </section>
      <section className="flex flex-col gap-4">
        <div>
          <h2 className="text-xl font-bold">API-Schlüssel</h2>
          <p className="text-sm text-muted">
            Für deine anderen Websites und Automationen: private Einträge lesen oder neue Einträge per API anlegen.
          </p>
        </div>
        <ApiKeys keys={(keys.data ?? []) as ApiKeyRow[]} enabled={Boolean(process.env.SUPABASE_SECRET_KEY)} />
      </section>
    </div>
  );
}
