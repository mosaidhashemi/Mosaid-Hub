/* eslint-disable @next/next/no-img-element */
import { Lock, Pencil } from "lucide-react";
import Link from "next/link";
import { ItemPreview } from "@/components/ItemPreview";
import { QuickCapture } from "@/components/hub/QuickCapture";
import { VideoPlayer } from "@/components/hub/VideoPlayer";
import { VideoEmbedFacade } from "@/components/hub/YouTubeFacade";
import { profileMediaUrl, videoEmbedUrl, videoThumbnail, videoThumbnailHd } from "@/lib/media";
import { ITEM_TYPES, TYPE_LABELS, type Item, type ItemType, type Profile } from "@/lib/types";
import { timeAgo } from "@/lib/utils";

export function ActivityPanel({ items }: { items: Item[] }) {
  return (
    <section className="glass flex flex-col gap-4 rounded-[24px] p-5">
      <h2 className="text-lg font-semibold">Deine Aktivität</h2>
      <QuickCapture />
      {items.length === 0 ? (
        <p className="text-sm text-muted">Noch keine Einträge – leg mit „Neuer Beitrag“ los.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((item) => {
            const isNew = Math.abs(Date.parse(item.updated_at) - Date.parse(item.created_at)) < 5000;
            return (
              <li key={item.id} className="flex items-center gap-3 rounded-2xl p-2 transition hover:bg-hover">
                <Link href={`/eintrag/${item.slug}`} className="h-11 w-14 shrink-0 overflow-hidden rounded-xl bg-sunken">
                  <ItemPreview item={item} />
                </Link>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    <span className={isNew ? "text-accent" : "text-accent-2"}>{isNew ? "Neu" : "Bearbeitet"}:</span>{" "}
                    {item.title}
                  </p>
                  <p className="flex items-center gap-1 text-xs text-muted">
                    {!item.is_public && <Lock className="h-3 w-3" />}
                    {timeAgo(item.updated_at)}
                  </p>
                </div>
                <Link href={`/admin/${item.id}`} className="btn btn-glass btn-sm !px-2" title="Bearbeiten">
                  <Pencil className="h-3.5 w-3.5" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function ProfilePanel({ profile }: { profile: Profile | null }) {
  if (!profile) return null;
  const version = profile.updated_at;
  const embed = videoEmbedUrl(profile.intro_video_url);
  return (
    <section className="glass flex flex-col gap-4 rounded-[24px] p-5">
      <div className="flex items-center gap-3">
        <div className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-white/20 bg-gradient-to-br from-cyan-400 to-violet-500 font-bold text-white">
          {profile.avatar_path ? (
            <img src={profileMediaUrl("avatar", version)} alt="" className="h-full w-full object-cover" />
          ) : (
            profile.name.slice(0, 1)
          )}
        </div>
        <div className="min-w-0">
          <h2 className="truncate text-lg font-semibold">{profile.name}</h2>
          {profile.tagline && <p className="line-clamp-2 text-xs text-muted">{profile.tagline}</p>}
        </div>
      </div>
      {profile.intro_video_path ? (
        <VideoPlayer src={profileMediaUrl("video", version)} compact />
      ) : embed ? (
        <div className="aspect-video overflow-hidden rounded-2xl border border-line">
          <VideoEmbedFacade
            embedUrl={embed}
            title="Mein Video"
            thumb={videoThumbnailHd(profile.intro_video_url)}
            thumbFallback={videoThumbnail(profile.intro_video_url) ?? undefined}
          />
        </div>
      ) : null}
      {profile.bio && <p className="whitespace-pre-line text-sm leading-relaxed text-muted">{profile.bio}</p>}
      {profile.links.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {profile.links.map((link) => (
            <a key={link.url} href={link.url} target="_blank" rel="noopener" className="btn btn-glass btn-sm">
              {link.label}
            </a>
          ))}
        </div>
      )}
    </section>
  );
}

export function StatsPanel({ counts }: { counts: Record<ItemType, number> }) {
  return (
    <section className="glass grid grid-cols-2 gap-2 rounded-[24px] p-3">
      {ITEM_TYPES.map((type) => (
        <Link
          key={type}
          href={`/?type=${type}`}
          className="rounded-2xl border border-transparent p-3 transition last:odd:col-span-2 hover:border-line hover:bg-hover"
        >
          <span className="text-gradient text-2xl font-bold">{counts[type]}</span>
          <span className="block text-xs text-muted">{TYPE_LABELS[type].plural}</span>
        </Link>
      ))}
    </section>
  );
}
