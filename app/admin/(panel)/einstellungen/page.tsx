import Link from "next/link";
import { DataExport } from "@/components/admin/DataExport";
import { ProfileForm } from "@/components/admin/ProfileForm";
import { getProfile } from "@/lib/items";
import { createClient } from "@/lib/supabase/server";

export default async function SettingsPage() {
  const profile = await getProfile(await createClient());

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-10">
      <section className="flex flex-col gap-4">
        <h1 className="text-2xl font-bold">Profil & mein Video</h1>
        {profile ? <ProfileForm profile={profile} /> : <p className="text-danger">Profil nicht gefunden.</p>}
      </section>
      <section id="sicherung" className="glass flex flex-col gap-3 rounded-[24px] p-5">
        <h2 className="text-lg font-semibold">Datensicherung</h2>
        <DataExport />
      </section>
      <section className="glass flex flex-col gap-2 rounded-[24px] p-5 text-sm">
        <h2 className="text-lg font-semibold">API-Schlüssel & KI-Apps</h2>
        <p className="text-muted">
          Schlüssel für deine Websites, den MCP-Server für Claude/Cursor und die Suche nach Bedeutung findest du jetzt
          unter{" "}
          <Link href="/admin/mcp" className="text-accent hover:underline">
            KI &amp; MCP
          </Link>
          .
        </p>
      </section>
    </div>
  );
}
