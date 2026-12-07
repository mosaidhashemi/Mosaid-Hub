import { Folder, Lock } from "lucide-react";
import Link from "next/link";
import { CollectionDialogButton, ShareButton } from "@/components/hub/CollectionDialog";
import { ItemPreview } from "@/components/ItemPreview";
import type { CollectionWithItems } from "@/lib/types";

export function CollectionCard({ collection, isAdmin }: { collection: CollectionWithItems; isAdmin: boolean }) {
  const previews = collection.items.slice(0, 3);
  const mediaCount = collection.items.filter((i) => i.file_path || i.external_url).length;
  const href = `/sammlungen/${collection.slug}`;

  return (
    <article className="glass glow-hover group flex flex-col gap-4 rounded-[24px] p-4">
      <Link href={href} className="relative block h-48">
        {/* Ordner-Lasche */}
        <span className="absolute left-3 top-0 h-6 w-24 rounded-t-xl border border-b-0 border-line bg-white/[0.06]" />
        <span className="absolute inset-x-0 bottom-0 top-4 rounded-[18px] border border-line bg-white/[0.04]" />
        {previews.length === 0 ? (
          <span className="absolute inset-x-6 bottom-4 top-9 grid place-items-center rounded-2xl border border-dashed border-line text-muted">
            <Folder className="h-8 w-8" />
          </span>
        ) : (
          previews
            .slice()
            .reverse()
            .map((item, idx, arr) => {
              const depth = arr.length - 1 - idx; // 0 = vorn
              return (
                <span
                  key={item.id}
                  className="absolute overflow-hidden rounded-2xl border border-white/15 shadow-2xl transition duration-500 group-hover:-translate-y-1"
                  style={{
                    left: `${22 + depth * 26}px`,
                    right: `${56 - depth * 22}px`,
                    top: `${40 - depth * 13}px`,
                    bottom: `${12 + depth * 13}px`,
                    opacity: 1 - depth * 0.25,
                    transform: `rotate(${depth * 2.5}deg)`,
                    zIndex: 10 - depth,
                    filter: depth ? `brightness(${1 - depth * 0.18})` : undefined,
                  }}
                >
                  <ItemPreview item={item} />
                </span>
              );
            })
        )}
      </Link>
      <div className="flex items-start justify-between gap-3 px-1">
        <div className="min-w-0">
          <h3 className="truncate text-lg font-semibold">
            <Link href={href} className="hover:text-cyan-200">
              {collection.name}
            </Link>
          </h3>
          {collection.description && <p className="line-clamp-1 text-sm text-muted">{collection.description}</p>}
        </div>
        {!collection.is_public && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-line px-2 py-0.5 text-[11px] text-muted">
            <Lock className="h-3 w-3" /> Privat
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2 px-1">
        <span className="chip !cursor-default !px-3 !py-1 text-xs">
          <Folder className="h-3.5 w-3.5" /> {collection.items.length} Elemente
        </span>
        <span className="chip !cursor-default !px-3 !py-1 text-xs">{mediaCount} {mediaCount === 1 ? "Medium" : "Medien"}</span>
        <span className="ml-auto flex flex-wrap gap-1.5">
          <Link href={href} className="btn btn-glass btn-sm">
            Ansehen
          </Link>
          {collection.is_public && <ShareButton path={href} />}
          {isAdmin && <CollectionDialogButton collection={collection} variant="edit" />}
        </span>
      </div>
    </article>
  );
}
