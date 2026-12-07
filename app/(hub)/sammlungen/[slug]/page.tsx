import { ChevronRight, Lock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CopyButton } from "@/components/CopyButton";
import { CollectionDialogButton, ShareButton } from "@/components/hub/CollectionDialog";
import { ItemGrid } from "@/components/ItemCard";
import { getCollectionBySlug, listItems } from "@/lib/items";
import { getOrigin } from "@/lib/origin";
import { getSessionInfo } from "@/lib/supabase/server";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { supabase } = await getSessionInfo();
  const collection = await getCollectionBySlug(supabase, slug);
  return { title: collection?.name ?? "Sammlung" };
}

export default async function CollectionPage({ params }: Props) {
  const { slug } = await params;
  const { supabase, isAdmin } = await getSessionInfo();
  const collection = await getCollectionBySlug(supabase, slug);
  if (!collection) notFound();
  const { items, total } = await listItems(supabase, {
    collectionId: collection.id,
    limit: 100,
    publicOnly: !isAdmin,
  });
  const snippet = `<script src="${await getOrigin()}/embed.js" data-collection="${collection.slug}"></script>`;

  return (
    <div className="flex flex-col gap-6">
      <nav className="flex items-center gap-1.5 text-sm italic text-muted">
        <Link href="/sammlungen" className="hover:text-text">
          Sammlungen
        </Link>
        <ChevronRight className="h-4 w-4" />
        <span>{collection.name}</span>
      </nav>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-3 text-3xl font-bold tracking-tight sm:text-4xl">
            {collection.name}
            {!collection.is_public && <Lock className="h-5 w-5 text-muted" />}
          </h1>
          {collection.description && <p className="mt-1 max-w-2xl text-muted">{collection.description}</p>}
          <p className="mt-1 text-sm text-muted">{total} Elemente</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {collection.is_public && <ShareButton path={`/sammlungen/${collection.slug}`} />}
          {isAdmin && collection.is_public && (
            <CopyButton text={snippet} label="Einbett-Code" />
          )}
          {isAdmin && <CollectionDialogButton collection={collection} variant="edit" />}
        </div>
      </div>
      {items.length > 0 ? (
        <ItemGrid items={items} isAdmin={isAdmin} />
      ) : (
        <div className="glass rounded-[24px] px-6 py-16 text-center text-muted">
          {isAdmin
            ? "Noch leer. Öffne einen Eintrag und wähle diese Sammlung im Prompt Inspector aus."
            : "Hier ist noch nichts Öffentliches."}
        </div>
      )}
    </div>
  );
}
