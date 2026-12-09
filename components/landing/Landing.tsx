/* eslint-disable @next/next/no-img-element */
import { Lock } from "lucide-react";
import Link from "next/link";
import { Thumb } from "@/components/hub/Thumb";
import { VideoPlayer } from "@/components/hub/VideoPlayer";
import { VideoEmbedFacade } from "@/components/hub/YouTubeFacade";
import {
  isImageMime,
  itemFileUrl,
  itemThumbUrl,
  profileMediaUrl,
  videoEmbedUrl,
  videoThumbnail,
  videoThumbnailHd,
} from "@/lib/media";
import type { Item, Profile } from "@/lib/types";

/** Bildquelle eines Eintrags für die Startseite (Bild, Cover oder Video-Vorschau). */
export function landingImage(item: Item) {
  const file = itemFileUrl(item);
  if (file && isImageMime(item.file_mime)) return { src: file, full: file, fallback: undefined };
  const thumb = itemThumbUrl(item);
  if (thumb) return { src: thumb, full: thumb, fallback: undefined };
  const video = videoThumbnailHd(item.external_url);
  if (video) return { src: video, full: video, fallback: videoThumbnail(item.external_url) ?? undefined };
  return null;
}

/** Startseite für Besucher: Intro-Video, kurzer Text und ausgewählte Bilder. */
export function Landing({ profile, items }: { profile: Profile | null; items: Item[] }) {
  const embed = videoEmbedUrl(profile?.intro_video_url);
  const hasVideo = Boolean(profile?.intro_video_path || embed);
  const images = items.map((item) => ({ item, image: landingImage(item) })).filter((x) => x.image);

  return (
    <div className="flex flex-col gap-14">
      <section className={`grid items-center gap-8 ${hasVideo ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]" : ""}`}>
        <div className="flex flex-col gap-5">
          {profile?.avatar_path && (
            <img
              src={profileMediaUrl("avatar", profile.updated_at)}
              alt=""
              className="h-20 w-20 rounded-full border-2 border-white/20 object-cover shadow-[0_0_30px_-6px_rgb(56_189_248)]"
            />
          )}
          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
            <span className="text-gradient">{profile?.name || "Creative Hub"}</span>
          </h1>
          {profile?.tagline && <p className="text-xl text-muted sm:text-2xl">{profile.tagline}</p>}
          {profile?.bio && <p className="max-w-xl whitespace-pre-line leading-relaxed text-muted">{profile.bio}</p>}
          <div className="flex flex-wrap gap-3">
            <Link href="/admin/login" className="btn btn-gradient !px-6 !py-3 !text-base">
              <Lock className="h-4 w-4" /> Zum geschützten Bereich
            </Link>
            {profile?.links.map((link) => (
              <a key={link.url} href={link.url} target="_blank" rel="noopener" className="btn btn-glass !py-3">
                {link.label}
              </a>
            ))}
          </div>
        </div>

        {hasVideo && (
          <div className="glass rounded-[26px] p-2 shadow-[0_0_60px_-20px_rgb(139_92_246)]">
            {profile?.intro_video_path ? (
              <div className="overflow-hidden rounded-[20px]">
                <VideoPlayer src={profileMediaUrl("video", profile.updated_at)} />
              </div>
            ) : (
              embed && (
                <div className="aspect-video overflow-hidden rounded-[20px] bg-black">
                  <VideoEmbedFacade
                    embedUrl={embed}
                    title="Mein Video"
                    thumb={videoThumbnailHd(profile?.intro_video_url)}
                    thumbFallback={videoThumbnail(profile?.intro_video_url) ?? undefined}
                  />
                </div>
              )
            )}
          </div>
        )}
      </section>

      {images.length > 0 && (
        <section className="flex flex-col gap-5">
          <h2 className="text-2xl font-bold">Einblicke</h2>
          <div className="columns-1 gap-4 sm:columns-2 xl:columns-3">
            {images.map(({ item, image }) => (
              <a
                key={item.id}
                href={image!.full}
                target="_blank"
                rel="noopener"
                className="glass glow-hover group mb-4 block break-inside-avoid overflow-hidden rounded-[20px] p-1.5"
                title={item.title}
              >
                <span className="block overflow-hidden rounded-[15px]">
                  <Thumb
                    src={image!.src}
                    fallback={image!.fallback}
                    alt={item.title}
                    className="w-full transition duration-500 group-hover:scale-[1.03]"
                  />
                </span>
                <span className="block truncate px-2 pb-1 pt-2 text-sm text-muted">{item.title}</span>
              </a>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
