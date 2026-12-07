import type { Metadata } from "next";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Anmelden", robots: { index: false } };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const confirmError = sp.fehler === "bestaetigung";
  return (
    <main className="grid flex-1 place-items-center px-5 py-16">
      <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-6">
        <h1 className="mb-1 text-2xl font-bold">Mosaid Hub</h1>
        <p className="mb-6 text-sm text-muted">Anmelden, um deine Bibliothek zu verwalten.</p>
        {confirmError && (
          <p className="mb-4 rounded-lg border border-danger/40 p-3 text-sm text-danger">
            Der Bestätigungslink ist ungültig oder abgelaufen. Bitte melde dich an oder registriere dich erneut.
          </p>
        )}
        <LoginForm />
      </div>
    </main>
  );
}
