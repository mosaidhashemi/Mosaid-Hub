import type { Metadata } from "next";
import Link from "next/link";
import { ThemeToggle } from "@/components/hub/ThemeToggle";
import { LogoMark } from "@/components/Logo";
import { BRAND } from "@/lib/brand";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Anmelden", robots: { index: false } };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const confirmError = sp.fehler === "bestaetigung";
  const next = typeof sp.weiter === "string" ? sp.weiter : undefined;
  return (
    <main className="stars relative flex min-h-screen flex-col items-center justify-center px-5 py-16">
      <ThemeToggle className="absolute right-5 top-5 z-20" />
      <div className="glass-frame relative z-10 w-full max-w-sm rounded-[26px] p-7">
        <div className="mb-6 flex items-center gap-3">
          <LogoMark size={40} />
          <div>
            <h1 className="text-xl font-extrabold tracking-[0.06em]">
              {BRAND.primary} <span className="font-semibold text-muted">{BRAND.secondary}</span>
            </h1>
            <p className="text-sm text-muted">Zugang nur für angemeldete Nutzer.</p>
          </div>
        </div>
        {confirmError && (
          <p className="mb-4 rounded-xl border border-danger/40 p-3 text-sm text-danger">
            Der Link ist ungültig oder abgelaufen. Bitte melde dich an oder fordere einen neuen Link an.
          </p>
        )}
        <LoginForm next={next} />
      </div>
      <Link href="/" className="relative z-10 mt-5 text-sm text-muted hover:text-text">
        ← Zur Startseite
      </Link>
    </main>
  );
}
