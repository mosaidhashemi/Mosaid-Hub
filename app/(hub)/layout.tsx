import { LogOut } from "lucide-react";
import { AppShell } from "@/components/hub/AppShell";
import { PublicShell } from "@/components/landing/PublicShell";
import { getProfile } from "@/lib/items";
import { getSessionInfo } from "@/lib/supabase/server";

/**
 * Angemeldet (Admin): voller Workspace. Ohne Anmeldung: nur Startseite und Rechtliches
 * (alles andere leitet proxy.ts zur Anmeldung um).
 */
export default async function HubLayout({ children }: { children: React.ReactNode }) {
  const { supabase, userId, isAdmin, email } = await getSessionInfo();
  if (userId && isAdmin) return <AppShell>{children}</AppShell>;

  const profile = await getProfile(supabase);
  if (userId) {
    // Angemeldet, aber ohne Freischaltung
    return (
      <PublicShell name={profile?.legal?.name || profile?.name}>
        <div className="glass mx-auto flex max-w-lg flex-col gap-4 rounded-[24px] p-8 text-center">
          <h1 className="text-2xl font-bold">Kein Zugriff</h1>
          <p className="text-muted">
            Das Konto {email} ist nicht für diesen Bereich freigeschaltet. Bitte melde dich mit dem richtigen Konto an.
          </p>
          <form action="/auth/logout" method="post">
            <button type="submit" className="btn btn-glass">
              <LogOut className="h-4 w-4" /> Abmelden
            </button>
          </form>
        </div>
      </PublicShell>
    );
  }
  return <PublicShell name={profile?.legal?.name || profile?.name}>{children}</PublicShell>;
}
