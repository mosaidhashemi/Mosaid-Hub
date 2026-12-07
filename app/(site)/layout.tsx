import Link from "next/link";

const NAV = [
  { href: "/", label: "Start" },
  { href: "/bibliothek", label: "Bibliothek" },
  { href: "/bibliothek?type=prompt", label: "Prompts" },
  { href: "/bibliothek?type=image", label: "Bilder" },
  { href: "/bibliothek?type=video", label: "Videos" },
];

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="sticky top-0 z-20 border-b border-line bg-bg/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3">
          <Link href="/" className="text-lg font-bold tracking-tight">
            Mosaid<span className="text-accent">.</span>Hub
          </Link>
          <nav className="flex items-center gap-1 overflow-x-auto text-sm">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="whitespace-nowrap rounded-lg px-3 py-1.5 text-muted hover:bg-surface hover:text-text"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-10">{children}</main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-5 py-6 text-xs text-muted">
          <span>© {new Date().getFullYear()} Mosaid Hub</span>
          <Link href="/admin" className="hover:text-text">
            Verwalten
          </Link>
        </div>
      </footer>
    </>
  );
}
