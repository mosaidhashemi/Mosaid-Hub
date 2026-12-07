import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/hub/AppShell";
import { getSessionInfo } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Verwaltung", robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { userId, email, isAdmin } = await getSessionInfo();
  if (!userId) redirect("/admin/login");

  return (
    <AppShell>
      {isAdmin ? (
        children
      ) : (
        <div className="glass rounded-[24px] border-danger/40 p-6 text-danger">
          Dieses Konto ({email}) hat keine Admin-Rechte. Nur das zuerst registrierte Konto darf die Bibliothek
          verwalten.
        </div>
      )}
    </AppShell>
  );
}
