import { Eye, Lock, Pencil, Star, WandSparkles } from "lucide-react";
import Link from "next/link";
import { DeleteItemButton } from "@/components/admin/DeleteItemButton";
import { AiBadge } from "@/components/AiBadge";
import { CopyButton } from "@/components/CopyButton";
import { FavoriteButton } from "@/components/hub/FavoriteButton";
import { ItemPreview } from "@/components/ItemPreview";
import { PlayButton } from "@/components/music/PlayButton";
import { TypeBadge } from "@/components/TypeBadge";
import { parseGitHubUrl, skillsAddCommand } from "@/lib/github";
import { isImageMime, itemFileUrl } from "@/lib/media";
import { toTracks, type Track } from "@/lib/music";
import { splitFrontmatter } from "@/lib/skill";
import type { Item } from "@/lib/types";

/** Ziel für öffentliche Ansichten (Einbettung): Bild bzw. Link statt der geschützten Detailseite. */
function mediaHref(item: Item) {
  const file = itemFileUrl(item);
  if (file && isImageMime(item.file_mime)) return file;
  return item.external_url;
}

function MaybeLink({ href, className, children, ...rest }: { href: string | null; className?: string; children: React.ReactNode; target?: string; rel?: string }) {
  if (!href) return <span className={className}>{children}</span>;
  return (
    <Link href={href} className={className} {...rest}>
      {children}
    </Link>
  );
}

export function ItemCard({
  item,
  isAdmin = false,
  newTab = false,
  tracks = [],
  publicView = false,
}: {
  item: Item;
  isAdmin?: boolean;
  newTab?: boolean;
  /** Warteschlange aller Songs der Ansicht (für die Abspiel-Taste) */
  tracks?: Track[];
  /** Öffentliche Ansicht (Einbettung): keine Links auf geschützte Seiten */
  publicView?: boolean;
}) {
  const href = publicView ? mediaHref(item) : `/eintrag/${item.slug}`;
  const linkProps = newTab ? { target: "_blank", rel: "noopener" } : {};
  const caption = item.description || item.prompt;
  const trackIndex = tracks.findIndex((t) => t.id === item.id);
  const github = item.type === "skill" ? parseGitHubUrl(item.external_url) : null;
  const skillName = github ? splitFrontmatter(item.body_md).meta.name : undefined;
  const install = github ? skillsAddCommand(github, typeof skillName === "string" ? skillName : undefined) : null;

  return (
    <article className="glass glow-hover group relative flex flex-col rounded-[22px] p-2">
      <MaybeLink href={href} {...linkProps} className="relative block aspect-[16/10] overflow-hidden rounded-[16px] bg-sunken">
        <ItemPreview item={item} className="transition duration-500 group-hover:scale-[1.03]" />
        <span className="absolute left-3 top-3 flex gap-1.5">
          <TypeBadge type={item.type} overlay />
          {item.ai_generated && <AiBadge model={item.model} overlay />}
          {isAdmin && !item.is_public && (
            <span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-black/45 px-2 py-0.5 text-[11px] text-white backdrop-blur-md">
              <Lock className="h-3 w-3" /> Privat
            </span>
          )}
        </span>
        {!isAdmin && item.is_featured && (
          <Star className="absolute right-3 top-3 h-4 w-4 fill-amber-300 text-amber-300 drop-shadow" />
        )}
      </MaybeLink>
      {trackIndex >= 0 && (
        // Außerhalb des Links, damit ein Klick abspielt statt die Seite zu öffnen
        <span className="pointer-events-none absolute inset-x-2 top-2 z-10 grid aspect-[16/10] place-items-center">
          <span className="pointer-events-auto">
            <PlayButton tracks={tracks} index={trackIndex} />
          </span>
        </span>
      )}
      {isAdmin && (
        <span className="absolute right-5 top-5 z-10">
          <FavoriteButton
            itemId={item.id}
            initial={item.is_featured}
            className="grid h-8 w-8 place-items-center rounded-full border border-white/25 bg-black/40 text-white backdrop-blur-md transition hover:bg-black/60"
          />
        </span>
      )}

      <div className="flex flex-1 flex-col gap-3 px-2.5 pb-2 pt-3">
        <div className="min-w-0">
          <h3 className="truncate text-[15px] font-semibold">
            <MaybeLink href={href} {...linkProps} className="hover:text-accent">
              {item.title}
            </MaybeLink>
          </h3>
          {caption && <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-muted">{caption}</p>}
        </div>
        <div className="mt-auto flex flex-wrap items-center gap-1.5">
          {item.prompt && <CopyButton text={item.prompt} />}
          {install && <CopyButton text={install} label="Install-Befehl" />}
          {href && (
            <Link href={href} {...linkProps} className="btn btn-glass btn-sm">
              <Eye className="h-3.5 w-3.5" /> Vorschau
            </Link>
          )}
          {isAdmin && (
            <>
              <Link href={`/admin/${item.id}`} className="btn btn-glass btn-sm !px-2.5" title="Bearbeiten">
                <Pencil className="h-3.5 w-3.5" />
              </Link>
              <Link href={`/studio?remix=${item.id}`} className="btn btn-glass btn-sm !px-2.5" title="Ergänzen / Remixen">
                <WandSparkles className="h-3.5 w-3.5" />
              </Link>
              <DeleteItemButton item={item} variant="icon" />
            </>
          )}
        </div>
      </div>
    </article>
  );
}

export function ItemGrid({
  items,
  isAdmin = false,
  newTab = false,
  publicView = false,
}: {
  items: Item[];
  isAdmin?: boolean;
  newTab?: boolean;
  publicView?: boolean;
}) {
  // Alle abspielbaren Songs dieser Ansicht bilden die Warteschlange
  const tracks = toTracks(items);
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 2xl:grid-cols-3">
      {items.map((item) => (
        <ItemCard key={item.id} item={item} isAdmin={isAdmin} newTab={newTab} tracks={tracks} publicView={publicView} />
      ))}
    </div>
  );
}
