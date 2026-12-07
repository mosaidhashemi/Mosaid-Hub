import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionInfo } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Verwaltung", robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, isAdmin } = await getSessionInfo();
  if (!user) redirect("/admin/login");

  return (
    <>
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-3">
          <div className="flex items-center gap-5">
            <Link href="/admin" className="font-bold">
              Mosaid<span className="text-accent">.</span>Hub <span className="font-normal text-muted">Verwaltung</span>
            </Link>
            <nav className="flex gap-1 text-sm">
              <Link href="/admin" className="rounded-lg px-3 py-1.5 text-muted hover:bg-surface-2 hover:text-text">
                Einträge
              </Link>
              <Link href="/admin/neu" className="rounded-lg px-3 py-1.5 text-muted hover:bg-surface-2 hover:text-text">
                Neu
              </Link>
              <Link href="/admin/einbinden" className="rounded-lg px-3 py-1.5 text-muted hover:bg-surface-2 hover:text-text">
                Einbinden
              </Link>
              <Link
                href="/admin/einstellungen"
                className="rounded-lg px-3 py-1.5 text-muted hover:bg-surface-2 hover:text-text"
              >
                Einstellungen
              </Link>
            </nav>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <Link href="/" target="_blank" className="text-muted hover:text-text">
              Website ansehen ↗
            </Link>
            <form action="/auth/logout" method="post">
              <button type="submit" className="btn btn-ghost !py-1.5">
                Abmelden
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8">
        {isAdmin ? (
          children
        ) : (
          <div className="rounded-2xl border border-danger/40 p-6 text-danger">
            Dieses Konto ({user.email}) hat keine Admin-Rechte. Nur das zuerst registrierte Konto darf die Bibliothek
            verwalten.
          </div>
        )}
      </main>
    </>
  );
}
