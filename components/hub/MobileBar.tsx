"use client";

import { BookOpen, LayoutGrid, LogOut, Menu, Plus, Search, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { NEW_POST_EVENT } from "@/components/hub/NewPostLauncher";
import { ADMIN_NAV, INSPIRATION_NAV, LINKS_NAV, PUBLIC_NAV, type NavItem } from "@/components/hub/SidebarNav";
import { ThemeToggle } from "@/components/hub/ThemeToggle";
import { PlayMyMusicButton } from "@/components/music/PlayMyMusicButton";

type Tab = { href: string; label: string; icon: typeof LayoutGrid; match: (path: string, type: string | null) => boolean };

const TABS_LEFT: Tab[] = [
  { href: "/", label: "Galerie", icon: LayoutGrid, match: (p, t) => p === "/" && t !== "prompt" },
  { href: "/?type=prompt", label: "Prompts", icon: Sparkles, match: (p, t) => p === "/" && t === "prompt" },
];
const TABS_RIGHT: Tab[] = [{ href: "/links", label: "Links", icon: BookOpen, match: (p) => p.startsWith("/links") }];

function TabLink({ tab, active }: { tab: Tab; active: boolean }) {
  const Icon = tab.icon;
  return (
    <Link
      href={tab.href}
      className={`flex flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${active ? "text-accent" : "text-muted"}`}
      aria-current={active ? "page" : undefined}
    >
      <Icon className="h-[22px] w-[22px]" strokeWidth={active ? 2.2 : 1.8} />
      {tab.label}
    </Link>
  );
}

function Group({ title, items, onNavigate, path, type }: { title: string; items: NavItem[]; onNavigate: () => void; path: string; type: string | null }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="px-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">{title}</h3>
      <div className="grid grid-cols-3 gap-2">
        {items.map((item) => {
          const Icon = item.icon;
          const active = item.match(path, type);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              {...(item.external ? { target: "_blank", rel: "noopener" } : {})}
              className={`flex min-h-[74px] flex-col items-center justify-center gap-1.5 rounded-2xl border px-1.5 py-2.5 text-center text-[12px] leading-tight transition ${
                active ? "border-accent/60 bg-accent/10 text-accent" : "border-line bg-hover/40 text-text active:bg-hover"
              }`}
            >
              <Icon className="h-5 w-5 shrink-0" strokeWidth={1.8} />
              <span className="line-clamp-2">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

/** Smartphone & Tablet: Leiste unten (wie eine App) und Menü mit allen Bereichen. */
export function MobileBar({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const type = params.get("type") ?? params.get("art");
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  // Musik-Player rutscht über die Leiste (siehe globals.css)
  useEffect(() => {
    document.documentElement.classList.add("has-bottom-bar");
    return () => document.documentElement.classList.remove("has-bottom-bar");
  }, []);

  // Menü offen: Seite dahinter nicht scrollen, Esc schließt
  useEffect(() => {
    if (!open) return;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = before;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <>
      <nav
        className="mobile-bar fixed inset-x-0 bottom-0 z-40 border-t border-line bg-[var(--input-bg)] pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
        aria-label="Hauptnavigation"
      >
        <div className="mx-auto flex h-16 max-w-xl items-stretch">
          {TABS_LEFT.map((tab) => (
            <TabLink key={tab.href} tab={tab} active={!open && tab.match(pathname, type)} />
          ))}
          {isAdmin ? (
            <div className="flex flex-1 items-center justify-center">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  window.dispatchEvent(new Event(NEW_POST_EVENT));
                }}
                className="btn btn-gradient grid h-12 w-12 place-items-center !rounded-full !p-0 shadow-[0_6px_22px_-6px_rgb(56_189_248)]"
                aria-label="Neuer Beitrag"
              >
                <Plus className="h-6 w-6" strokeWidth={2.5} />
              </button>
            </div>
          ) : null}
          {TABS_RIGHT.map((tab) => (
            <TabLink key={tab.href} tab={tab} active={!open && tab.match(pathname, type)} />
          ))}
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            className={`flex flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${open ? "text-accent" : "text-muted"}`}
            aria-expanded={open}
          >
            {open ? <X className="h-[22px] w-[22px]" /> : <Menu className="h-[22px] w-[22px]" strokeWidth={1.8} />}
            Menü
          </button>
        </div>
      </nav>

      {open && (
        <div className="fixed inset-0 z-[39] bg-black/45 backdrop-blur-[2px] lg:hidden" onClick={close}>
          <div
            className="glass-frame absolute inset-x-0 bottom-0 flex max-h-[86vh] flex-col gap-5 overflow-y-auto rounded-t-[26px] px-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] pt-3"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-label="Menü"
          >
            <span className="mx-auto h-1.5 w-10 shrink-0 rounded-full bg-line" aria-hidden />
            <form action="/" method="get" className="relative" onSubmit={close}>
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input type="search" name="q" placeholder="Bibliothek durchsuchen …" className="input !rounded-full !pl-11" />
            </form>
            <Group title="Bibliothek" items={PUBLIC_NAV} onNavigate={close} path={pathname} type={type} />
            {isAdmin && (
              <>
                <Group title="Inspiration" items={INSPIRATION_NAV} onNavigate={close} path={pathname} type={type} />
                <Group title="Wissen & Links" items={LINKS_NAV} onNavigate={close} path={pathname} type={type} />
                <Group title="Verwaltung" items={ADMIN_NAV} onNavigate={close} path={pathname} type={type} />
              </>
            )}
            <div className="flex items-center gap-2 border-t border-line pt-4">
              <ThemeToggle />
              <PlayMyMusicButton />
              {isAdmin && (
                <form action="/auth/logout" method="post" className="ml-auto">
                  <button type="submit" className="btn btn-glass">
                    <LogOut className="h-4 w-4" /> Abmelden
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/** Suchfeld oben – auf dem Handy nur in der Galerie (sonst über das Menü). */
export function MobileSearch() {
  const pathname = usePathname();
  const params = useSearchParams();
  if (pathname !== "/") return null;
  return (
    <form action="/" method="get" className="relative mx-4 mt-3 md:hidden">
      <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
      <input type="search" name="q" defaultValue={params.get("q") ?? ""} placeholder="Suche…" className="input !rounded-full !pl-11" />
      {params.get("type") && <input type="hidden" name="type" value={params.get("type") ?? ""} />}
    </form>
  );
}
