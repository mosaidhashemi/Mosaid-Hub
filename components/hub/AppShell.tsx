/* eslint-disable @next/next/no-img-element */
import { LogIn, LogOut, Search, Settings } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/Logo";
import { MobileBar, MobileSearch } from "@/components/hub/MobileBar";
import { SidebarNav } from "@/components/hub/SidebarNav";
import { NewPostLauncher } from "@/components/hub/NewPostLauncher";
import { ThemeToggle } from "@/components/hub/ThemeToggle";
import { PlayMyMusicButton } from "@/components/music/PlayMyMusicButton";
import { getProfile, listCollectionsBasic } from "@/lib/items";
import { profileMediaUrl } from "@/lib/media";
import { getSessionInfo } from "@/lib/supabase/server";

export async function AppShell({ children }: { children: React.ReactNode }) {
  const { supabase, isAdmin } = await getSessionInfo();
  const [profile, collections] = await Promise.all([
    getProfile(supabase),
    isAdmin ? listCollectionsBasic(supabase) : Promise.resolve([]),
  ]);
  const initials = (profile?.name ?? "M").slice(0, 1).toUpperCase();

  return (
    <div className="stars relative min-h-screen p-0 sm:p-4 lg:p-6">
      {/* Handy: volle Breite ohne Rahmenabstand, unten Platz für die Leiste */}
      <div className="glass-frame relative z-10 mx-auto flex min-h-screen max-w-[1600px] flex-col rounded-none pb-[calc(4rem+env(safe-area-inset-bottom))] sm:min-h-[calc(100vh-2rem)] sm:rounded-[28px] lg:min-h-[calc(100vh-3rem)] lg:pb-0">
        <header className="flex items-center gap-3 border-b border-line px-4 py-3 sm:px-6 sm:py-3.5 lg:gap-6">
          <Logo />
          <form action="/" method="get" className="relative ml-2 hidden max-w-xl flex-1 md:block">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              name="q"
              placeholder="Suche…"
              className="input !rounded-full !py-2.5 !pl-11"
              aria-label="Suchen"
            />
          </form>
          <div className="ml-auto flex items-center gap-1.5 sm:gap-3">
            {isAdmin && <NewPostLauncher collections={collections} />}
            <div className="hidden lg:block">
              <PlayMyMusicButton />
            </div>
            <ThemeToggle />
            {isAdmin ? (
              <>
                <Link href="/admin/einstellungen" className="btn btn-glass hidden !p-2.5 sm:inline-flex" title="Einstellungen">
                  <Settings className="h-4 w-4" />
                </Link>
                <form action="/auth/logout" method="post" className="hidden lg:block">
                  <button type="submit" className="btn btn-glass !p-2.5" title="Abmelden">
                    <LogOut className="h-4 w-4" />
                  </button>
                </form>
              </>
            ) : (
              <Link href="/admin/login" className="btn btn-glass !p-2.5" title="Anmelden">
                <LogIn className="h-4 w-4" />
              </Link>
            )}
            <Link
              href="/"
              className="hidden h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-white/20 bg-gradient-to-br sm:grid from-cyan-400 to-violet-500 text-sm font-bold text-white shadow-[0_0_18px_-4px_rgb(56_189_248)]"
              title={profile?.name ?? ""}
            >
              {profile?.avatar_path ? (
                <img src={profileMediaUrl("avatar", profile.updated_at)} alt="" className="h-full w-full object-cover" />
              ) : (
                initials
              )}
            </Link>
          </div>
        </header>

        <Suspense>
          <MobileSearch />
        </Suspense>

        <div className="flex flex-1">
          <aside className="hidden w-64 shrink-0 border-r border-line px-4 py-8 lg:block">
            <Suspense>
              <SidebarNav isAdmin={isAdmin} />
            </Suspense>
          </aside>
          <main className="min-w-0 flex-1 overflow-x-clip px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-8">{children}</main>
        </div>

        <footer className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line px-4 py-4 text-xs text-muted sm:px-6">
          <span>
            © {new Date().getFullYear()} {profile?.legal?.name || profile?.name || "Creative Hub"}
          </span>
          <nav className="ml-auto flex flex-wrap gap-x-4 gap-y-1" aria-label="Rechtliches">
            <Link href="/impressum" className="hover:text-text">
              Impressum
            </Link>
            <Link href="/datenschutz" className="hover:text-text">
              Datenschutz
            </Link>
            <Link href="/ki-hinweis" className="hover:text-text">
              KI-Hinweis
            </Link>
          </nav>
        </footer>
      </div>
      <Suspense>
        <MobileBar isAdmin={isAdmin} />
      </Suspense>
    </div>
  );
}
