/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { connection } from "next/server";
import { ItemGrid } from "@/components/ItemCard";
import { getProfile, listItems } from "@/lib/items";
import { profileMediaUrl, videoEmbedUrl } from "@/lib/media";
import { createPublicClient } from "@/lib/supabase/public";
import { ITEM_TYPES, TYPE_LABELS } from "@/lib/types";

export default async function HomePage() {
  await connection();
  const supabase = createPublicClient();
  const [profile, featured, latest] = await Promise.all([
    getProfile(supabase),
    listItems(supabase, { featured: true, limit: 6, publicOnly: true }),
    listItems(supabase, { limit: 6, publicOnly: true }),
  ]);

  const version = profile?.updated_at ?? "";
  const videoEmbed = videoEmbedUrl(profile?.intro_video_url);
  const hasUploadedVideo = Boolean(profile?.intro_video_path);
  const highlight = featured.items.length > 0 ? featured.items : latest.items;

  return (
    <div className="flex flex-col gap-16">
      <section className="grid items-center gap-10 lg:grid-cols-[1fr_1.15fr]">
        <div className="flex flex-col gap-5">
          {profile?.avatar_path && (
            <img
              src={profileMediaUrl("avatar", version)}
              alt={profile.name}
              className="h-20 w-20 rounded-full border border-line object-cover"
            />
          )}
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{profile?.name ?? "Mosaid"}</h1>
          {profile?.tagline && <p className="text-lg text-muted">{profile.tagline}</p>}
          {profile?.bio && <p className="whitespace-pre-line leading-relaxed">{profile.bio}</p>}
          <div className="flex flex-wrap gap-2">
            <Link href="/bibliothek" className="btn btn-primary">
              Zur Bibliothek
            </Link>
            {profile?.links.map((link) => (
              <a key={link.url} href={link.url} target="_blank" rel="noopener" className="btn btn-ghost">
                {link.label}
              </a>
            ))}
          </div>
        </div>

        <div className="overflow-hidden rounded-3xl border border-line bg-surface">
          {hasUploadedVideo ? (
            <video
              src={profileMediaUrl("video", version)}
              controls
              playsInline
              preload="metadata"
              className="aspect-video w-full bg-black"
            />
          ) : videoEmbed ? (
            <iframe
              src={videoEmbed}
              title="Mein Video"
              className="aspect-video w-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              allowFullScreen
            />
          ) : (
            <div className="grid aspect-video place-items-center p-8 text-center text-sm text-muted">
              Hier erscheint dein eigenes Video. Lade es unter „Verwalten → Einstellungen“ hoch.
            </div>
          )}
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {ITEM_TYPES.map((type) => (
          <Link
            key={type}
            href={`/bibliothek?type=${type}`}
            className="rounded-2xl border border-line bg-surface p-5 transition hover:border-accent/60"
          >
            <span className="text-sm text-muted">Bibliothek</span>
            <span className="mt-1 block text-xl font-semibold">{TYPE_LABELS[type].plural}</span>
          </Link>
        ))}
      </section>

      <section className="flex flex-col gap-5">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-2xl font-bold tracking-tight">
            {featured.items.length > 0 ? "Highlights" : "Neueste Einträge"}
          </h2>
          <Link href="/bibliothek" className="text-sm text-accent hover:underline">
            Alle ansehen →
          </Link>
        </div>
        {highlight.length > 0 ? (
          <ItemGrid items={highlight} />
        ) : (
          <p className="rounded-2xl border border-dashed border-line p-8 text-center text-muted">
            Noch keine öffentlichen Einträge.
          </p>
        )}
      </section>
    </div>
  );
}
