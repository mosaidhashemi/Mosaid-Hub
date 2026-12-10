"use client";

import {
  BookOpen,
  Bot,
  Clapperboard,
  Code2,
  FolderGit2,
  FolderOpen,
  Globe,
  Layers,
  LayoutGrid,
  ListChecks,
  Mic,
  MonitorPlay,
  MonitorSmartphone,
  Music,
  Puzzle,
  Settings,
  Sparkles,
  Star,
  Users,
  WandSparkles,
  Wrench,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

type NavItem = {
  href: string;
  label: string;
  icon: React.ElementType;
  match: (path: string, type: string | null) => boolean;
  /** Externe Seite in neuem Tab */
  external?: boolean;
};

const PUBLIC_NAV: NavItem[] = [
  { href: "/", label: "Galerie", icon: LayoutGrid, match: (p, t) => p === "/" && !["prompt", "music", "skill", "repo"].includes(t ?? "") },
  { href: "/?type=prompt", label: "Prompts", icon: Sparkles, match: (p, t) => p === "/" && t === "prompt" },
  { href: "/?type=music", label: "Musik", icon: Music, match: (p, t) => p === "/" && t === "music" },
  { href: "/?type=skill", label: "Skills", icon: Puzzle, match: (p, t) => p === "/" && t === "skill" },
  { href: "/?type=repo", label: "Repos", icon: FolderGit2, match: (p, t) => p === "/" && t === "repo" },
  { href: "/sammlungen", label: "Sammlungen", icon: FolderOpen, match: (p) => p.startsWith("/sammlungen") },
  { href: "/stack", label: "KI-Stack", icon: Layers, match: (p) => p.startsWith("/stack") },
  { href: "/favoriten", label: "Favoriten", icon: Star, match: (p) => p.startsWith("/favoriten") },
];

/** Eigene Leiste: Stimmen, Influencer und YouTube-Links nach Nischen */
const INSPIRATION_NAV: NavItem[] = [
  { href: "/creator?art=stimme", label: "Stimmen", icon: Mic, match: (p, t) => p === "/creator" && t === "stimme" },
  { href: "/creator?art=influencer", label: "Influencer", icon: Users, match: (p, t) => p === "/creator" && t === "influencer" },
  { href: "/creator?art=youtube", label: "YouTube", icon: MonitorPlay, match: (p, t) => p === "/creator" && t === "youtube" },
];

/** Eigene Leiste: Link-Bibliothek für Websites, Tools und Wissen */
const LINKS_NAV: NavItem[] = [
  { href: "/links?art=website", label: "Websites", icon: Globe, match: (p, t) => p === "/links" && t === "website" },
  { href: "/links?art=tool", label: "Tools", icon: Wrench, match: (p, t) => p === "/links" && t === "tool" },
  { href: "/links?art=wissen", label: "Wissen", icon: BookOpen, match: (p, t) => p === "/links" && t === "wissen" },
];

function GroupTitle({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-4 mb-1 mt-4 flex items-center gap-2">
      <span className="h-px flex-1 bg-line" />
      <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">{children}</span>
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}

const ADMIN_NAV: NavItem[] = [
  { href: "/studio", label: "Prompt-Studio", icon: WandSparkles, match: (p) => p.startsWith("/studio") },
  {
    href: "/admin",
    label: "Verwaltung",
    icon: ListChecks,
    match: (p) => p === "/admin" || /^\/admin\/[0-9a-f-]{36}$/.test(p) || p === "/admin/neu",
  },
  { href: "/admin/repos", label: "Repos importieren", icon: FolderGit2, match: (p) => p.startsWith("/admin/repos") },
  { href: "/admin/import", label: "Video-Analyse import.", icon: Clapperboard, match: (p) => p.startsWith("/admin/import") },
  { href: "https://reavideo.video/#tool", label: "Rea Video ↗", icon: Clapperboard, match: () => false, external: true },
  { href: "/admin/stack", label: "Stack verwalten", icon: Layers, match: (p) => p.startsWith("/admin/stack") },
  { href: "/admin/mcp", label: "KI & MCP", icon: Bot, match: (p) => p.startsWith("/admin/mcp") },
  { href: "/admin/apps", label: "Apps & Erweiterung", icon: MonitorSmartphone, match: (p) => p.startsWith("/admin/apps") },
  { href: "/admin/einbinden", label: "Einbinden", icon: Code2, match: (p) => p.startsWith("/admin/einbinden") },
  { href: "/admin/einstellungen", label: "Einstellungen", icon: Settings, match: (p) => p.startsWith("/admin/einstellungen") },
];

function NavLink({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      {...(item.external ? { target: "_blank", rel: "noopener" } : {})}
      className={`group relative flex items-center gap-3 rounded-2xl px-4 py-2.5 text-[15px] transition ${
        active
          ? "glass text-text glow-cyan"
          : "text-muted hover:bg-hover hover:text-text"
      }`}
    >
      {active && (
        <span className="absolute -left-[13px] top-1/2 h-7 w-1 -translate-y-1/2 rounded-full bg-gradient-to-b from-cyan-300 to-violet-400 shadow-[0_0_12px_rgb(56_189_248)]" />
      )}
      <Icon className={`h-[18px] w-[18px] ${active ? "text-accent" : ""}`} strokeWidth={1.8} />
      {item.label}
    </Link>
  );
}

export function SidebarNav({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const type = params.get("type") ?? params.get("art");
  return (
    <nav className="flex flex-col gap-1.5">
      {PUBLIC_NAV.map((item) => (
        <NavLink key={item.href} item={item} active={item.match(pathname, type)} />
      ))}
      {isAdmin && (
        <>
          <GroupTitle>Inspiration</GroupTitle>
          {INSPIRATION_NAV.map((item) => (
            <NavLink key={item.href} item={item} active={item.match(pathname, type)} />
          ))}
          <GroupTitle>Wissen &amp; Links</GroupTitle>
          {LINKS_NAV.map((item) => (
            <NavLink key={item.href} item={item} active={item.match(pathname, type)} />
          ))}
          <div className="mx-4 my-3 h-px bg-line" />
          {ADMIN_NAV.map((item) => (
            <NavLink key={item.href} item={item} active={item.match(pathname, type)} />
          ))}
        </>
      )}
    </nav>
  );
}

/** Kompakte Navigation für kleine Bildschirme */
export function MobileNav({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const type = params.get("type") ?? params.get("art");
  const items = isAdmin ? [...PUBLIC_NAV, ...INSPIRATION_NAV, ...LINKS_NAV, ...ADMIN_NAV] : PUBLIC_NAV;
  return (
    <nav className="scroll-thin flex gap-2 overflow-x-auto px-4 pb-3 lg:hidden">
      {items.map((item) => {
        const Icon = item.icon;
        const active = item.match(pathname, type);
        return (
          <Link
            key={item.href}
            href={item.href}
            {...(item.external ? { target: "_blank", rel: "noopener" } : {})}
            className={`chip ${active ? "chip-active" : ""}`}
          >
            <Icon className="h-4 w-4" strokeWidth={1.8} />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
