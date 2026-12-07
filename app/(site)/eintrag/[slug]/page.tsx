import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { CopyButton } from "@/components/CopyButton";
import { ItemMedia } from "@/components/ItemMedia";
import { TypeBadge } from "@/components/TypeBadge";
import { getItemBySlug } from "@/lib/items";
import { itemFileUrl } from "@/lib/media";
import { createPublicClient } from "@/lib/supabase/public";
import { formatDate } from "@/lib/utils";

type Props = { params: Promise<{ slug: string }> };

const loadItem = cache(async (slug: string) => {
  await connection();
  return getItemBySlug(createPublicClient(), slug);
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const item = await loadItem(slug);
  if (!item) return { title: "Nicht gefunden" };
  return {
    title: item.title,
    description: item.description ?? item.prompt?.slice(0, 160) ?? undefined,
  };
}

export default async function ItemPage({ params }: Props) {
  const { slug } = await params;
  const item = await loadItem(slug);
  if (!item || !item.is_public) notFound();

  const file = itemFileUrl(item);
  const paramEntries = Object.entries(item.params ?? {});
  const dataText =
    item.data === null || item.data === undefined
      ? null
      : typeof item.data === "string"
        ? item.data
        : JSON.stringify(item.data, null, 2);

  return (
    <article className="mx-auto flex max-w-4xl flex-col gap-8">
      <div className="flex flex-col gap-3">
        <Link href={`/bibliothek?type=${item.type}`} className="text-sm text-muted hover:text-text">
          ← Zurück zur Bibliothek
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <TypeBadge type={item.type} />
          {item.model && <span className="text-sm text-muted">{item.model}</span>}
          <span className="text-sm text-muted">{formatDate(item.created_at)}</span>
        </div>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{item.title}</h1>
        {item.description && <p className="whitespace-pre-line text-lg text-muted">{item.description}</p>}
      </div>

      <ItemMedia item={item} />

      {item.prompt && (
        <section className="rounded-2xl border border-line bg-surface p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="font-semibold">Prompt</h2>
            <CopyButton text={item.prompt} label="Prompt kopieren" />
          </div>
          <pre className="whitespace-pre-wrap break-words font-mono text-sm leading-relaxed">{item.prompt}</pre>
        </section>
      )}

      {item.negative_prompt && (
        <section className="rounded-2xl border border-line bg-surface p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="font-semibold">Negativ-Prompt</h2>
            <CopyButton text={item.negative_prompt} />
          </div>
          <pre className="whitespace-pre-wrap break-words font-mono text-sm leading-relaxed text-muted">
            {item.negative_prompt}
          </pre>
        </section>
      )}

      {paramEntries.length > 0 && (
        <section className="rounded-2xl border border-line bg-surface p-5">
          <h2 className="mb-3 font-semibold">Parameter</h2>
          <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
            {paramEntries.map(([key, value]) => (
              <div key={key} className="flex justify-between gap-4 border-b border-line py-1.5 text-sm">
                <dt className="text-muted">{key}</dt>
                <dd className="text-right font-mono">{typeof value === "string" ? value : JSON.stringify(value)}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {dataText && (
        <section className="rounded-2xl border border-line bg-surface p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="font-semibold">Daten</h2>
            <CopyButton text={dataText} />
          </div>
          <pre className="max-h-[60vh] overflow-auto whitespace-pre-wrap break-words font-mono text-xs leading-relaxed">
            {dataText}
          </pre>
        </section>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {file && (
          <a href={`${file}&download=1`} className="btn btn-ghost">
            Datei herunterladen
          </a>
        )}
        {item.external_url && (
          <a href={item.external_url} target="_blank" rel="noopener" className="btn btn-ghost">
            Link öffnen ↗
          </a>
        )}
      </div>

      {item.tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {item.tags.map((tag) => (
            <Link
              key={tag}
              href={`/bibliothek?tag=${encodeURIComponent(tag)}`}
              className="rounded-md bg-surface px-2 py-0.5 text-xs text-muted hover:text-text"
            >
              #{tag}
            </Link>
          ))}
        </div>
      )}
    </article>
  );
}
