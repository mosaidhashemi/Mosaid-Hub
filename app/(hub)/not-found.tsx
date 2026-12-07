import Link from "next/link";

export default function NotFound() {
  return (
    <div className="glass mx-auto flex max-w-lg flex-col items-center gap-4 rounded-[24px] px-6 py-16 text-center">
      <h1 className="text-3xl font-bold">Nicht gefunden</h1>
      <p className="text-muted">Diesen Eintrag gibt es nicht oder er ist privat.</p>
      <Link href="/" className="btn btn-gradient">
        Zur Galerie
      </Link>
    </div>
  );
}
