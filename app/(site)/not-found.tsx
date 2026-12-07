import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex flex-col items-center gap-4 py-20 text-center">
      <h1 className="text-3xl font-bold">Nicht gefunden</h1>
      <p className="text-muted">Diesen Eintrag gibt es nicht oder er ist privat.</p>
      <Link href="/bibliothek" className="btn btn-primary">
        Zur Bibliothek
      </Link>
    </div>
  );
}
