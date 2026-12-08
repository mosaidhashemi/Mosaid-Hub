/** Rahmen für Rechtstexte (Impressum, Datenschutz, KI-Hinweis). */
export function LegalPage({ title, updated, children }: { title: string; updated?: string; children: React.ReactNode }) {
  return (
    <article className="glass mx-auto flex max-w-3xl flex-col gap-6 rounded-[24px] p-6 sm:p-10">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
        {updated && <p className="mt-1 text-sm text-muted">Stand: {updated}</p>}
      </header>
      <div className="legal flex flex-col gap-5 text-[15px] leading-relaxed">{children}</div>
    </article>
  );
}

export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}
