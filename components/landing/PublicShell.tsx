import { LogIn } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/hub/ThemeToggle";

/** Rahmen für Besucher ohne Anmeldung: Logo, Anmelden, Rechtliches. */
export function PublicShell({ name, children }: { name?: string | null; children: React.ReactNode }) {
  return (
    <div className="stars relative min-h-screen p-2 sm:p-4 lg:p-6">
      <div className="glass-frame relative z-10 mx-auto flex min-h-[calc(100vh-1rem)] max-w-[1400px] flex-col rounded-[28px] sm:min-h-[calc(100vh-2rem)] lg:min-h-[calc(100vh-3rem)]">
        <header className="flex items-center gap-2 border-b border-line px-3 py-3 sm:gap-3 sm:px-6 sm:py-3.5">
          <Logo />
          <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-3">
            <ThemeToggle />
            <Link href="/admin/login" className="btn btn-gradient !px-3.5 sm:!px-5">
              <LogIn className="h-4 w-4" /> Anmelden
            </Link>
          </div>
        </header>
        <main className="min-w-0 flex-1 overflow-x-clip px-4 py-8 sm:px-8 lg:px-12 lg:py-12">{children}</main>
        <footer className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line px-4 py-4 text-xs text-muted sm:px-6">
          <span>
            © {new Date().getFullYear()} {name || "Creative Hub"}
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
    </div>
  );
}
