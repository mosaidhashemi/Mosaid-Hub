/* eslint-disable @next/next/no-img-element */
import { ChevronRight, Download, ExternalLink, Lock, Pencil, WandSparkles } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { CopyButton } from "@/components/CopyButton";
import { CollectionPicker } from "@/components/hub/CollectionPicker";
import { FavoriteButton } from "@/components/hub/FavoriteButton";
import { VersionTree } from "@/components/hub/VersionTree";
import { VideoPlayer } from "@/components/hub/VideoPlayer";
import { VideoEmbedFacade } from "@/components/hub/YouTubeFacade";
import { ItemPreview } from "@/components/ItemPreview";
import { AudioEmbedFacade } from "@/components/music/AudioEmbedFacade";
import { TrackHero } from "@/components/music/TrackHero";
import { TypeBadge } from "@/components/TypeBadge";
import { getFamily, getItemBySlug, getItemCollectionIds, listCollectionsBasic } from "@/lib/items";
import {
  audioEmbed,
  directAudioUrl,
  isImageMime,
  isVideoMime,
  itemFileUrl,
  itemThumbUrl,
  musicServiceName,
  videoEmbedUrl,
  videoThumbnail,
  videoThumbnailHd,
} from "@/lib/media";
import { toTrack, toTracks } from "@/lib/music";
import { getSessionInfo } from "@/lib/supabase/server";
import { TYPE_LABELS, type Item } from "@/lib/types";
import { formatDate } from "@/lib/utils";

type Props = { params: Promise<{ slug: string }> };

const loadItem = cache(async (slug: string) => {
  const { supabase } = await getSessionInfo();
  return getItemBySlug(supabase, slug);
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const item = await loadItem(slug);
  if (!item) return { title: "Nicht gefunden" };
  return { title: item.title, description: item.description ?? item.prompt?.slice(0, 160) ?? undefined };
}

function Media({ item, family }: { item: Item; family: Item[] }) {
  const file = itemFileUrl(item);
  const embed = videoEmbedUrl(item.external_url);

  if (item.type === "music") {
    const own = toTrack(item);
    if (own) {
      // Warteschlange: dieser Song und seine Versionen
      const familyTracks = toTracks(family);
      const queue = familyTracks.some((t) => t.id === own.id) ? familyTracks : [own];
      return <TrackHero tracks={queue} index={queue.findIndex((t) => t.id === own.id)} title={item.title} />;
    }
    const audio = audioEmbed(item.external_url);
    if (audio) return <AudioEmbedFacade embed={audio} title={item.title} cover={itemThumbUrl(item)} />;
    return <TrackHero tracks={[]} index={0} title={item.title} />;
  }

  if (file && isImageMime(item.file_mime)) {
    return (
      <a href={file} target="_blank" rel="noopener" className="glass block overflow-hidden rounded-[24px] p-2">
        <img src={file} alt={item.title} className="mx-auto max-h-[72vh] w-auto rounded-[18px] object-contain" />
      </a>
    );
  }
  if (file && isVideoMime(item.file_mime)) {
    return (
      <div className="glass rounded-[24px] p-2">
        <VideoPlayer src={file} poster={itemThumbUrl(item) ?? undefined} />
      </div>
    );
  }
  if (embed) {
    return (
      <div className="glass rounded-[24px] p-2">
        <div className="aspect-video overflow-hidden rounded-[18px] bg-black">
          <VideoEmbedFacade
            embedUrl={embed}
            title={item.title}
            thumb={itemThumbUrl(item) ?? videoThumbnailHd(item.external_url)}
            thumbFallback={videoThumbnail(item.external_url) ?? undefined}
          />
        </div>
      </div>
    );
  }
  return (
    <div className="glass aspect-video overflow-hidden rounded-[24px] p-2">
      <div className="h-full overflow-hidden rounded-[18px]">
        <ItemPreview item={item} big />
      </div>
    </div>
  );
}

export default async function ItemPage({ params }: Props) {
  const { slug } = await params;
  const item = await loadItem(slug);
  if (!item) notFound();

  const { supabase, isAdmin } = await getSessionInfo();
  const [family, collections, selected] = await Promise.all([
    getFamily(supabase, item.id),
    isAdmin ? listCollectionsBasic(supabase) : Promise.resolve([]),
    isAdmin ? getItemCollectionIds(supabase, item.id) : Promise.resolve([]),
  ]);

  const file = itemFileUrl(item);
  const directAudio = directAudioUrl(item.external_url);
  const service = musicServiceName(item.external_url);
  const isMusic = item.type === "music";
  const params_ = Object.entries(item.params ?? {}).filter(([key]) => key !== "Grundidee");
  const dataText =
    item.data === null || item.data === undefined
      ? null
      : typeof item.data === "string"
        ? item.data
        : JSON.stringify(item.data, null, 2);

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-5">
        <nav className="flex items-center gap-1.5 text-sm italic text-muted">
          <Link href="/" className="hover:text-text">
            Galerie
          </Link>
          <ChevronRight className="h-4 w-4" />
          <Link href={`/?type=${item.type}`} className="hover:text-text">
            {TYPE_LABELS[item.type].singular}-Details
          </Link>
        </nav>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_390px]">
          <div className="flex min-w-0 flex-col gap-5">
            <Media item={item} family={family} />
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <TypeBadge type={item.type} />
                {!item.is_public && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-line px-2.5 py-0.5 text-[11px] text-muted">
                    <Lock className="h-3 w-3" /> Privat
                  </span>
                )}
                <span className="text-sm text-muted">{formatDate(item.created_at)}</span>
              </div>
              <h1 className="text-3xl font-bold tracking-tight">{item.title}</h1>
              {item.description && <p className="whitespace-pre-line text-muted">{item.description}</p>}
              {item.tags.length > 0 && (
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {item.tags.map((tag) => (
                    <Link key={tag} href={`/?tag=${encodeURIComponent(tag)}`} className="chip !px-3 !py-1 text-xs">
                      #{tag}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Prompt Inspector */}
          <aside className="relative self-start">
            <div className="glass absolute inset-0 translate-x-2.5 translate-y-2.5 rounded-[24px] opacity-40" aria-hidden />
            <div className="glass absolute inset-0 translate-x-[5px] translate-y-[5px] rounded-[24px] opacity-70" aria-hidden />
            <div className="glass relative flex flex-col gap-5 rounded-[24px] p-6">
              <h2 className="text-xl font-semibold">Prompt Inspector</h2>
              <div className="scroll-thin flex max-h-[46vh] flex-col gap-3 overflow-y-auto pr-1 text-[15px] leading-relaxed">
                {item.prompt ? (
                  <p className="whitespace-pre-wrap break-words">
                    <span className="font-semibold text-muted">{isMusic ? "Musik-Prompt: " : "Prompt: "}</span>
                    {item.prompt}
                  </p>
                ) : (
                  <p className="text-muted">Kein Prompt hinterlegt.</p>
                )}
                {item.negative_prompt && (
                  <p className="whitespace-pre-wrap break-words text-sm text-muted">
                    <span className="font-semibold">Negativ: </span>
                    {item.negative_prompt}
                  </p>
                )}
                {(item.model || params_.length > 0) && (
                  <dl className="flex flex-col gap-1 text-sm">
                    {item.model && (
                      <div>
                        <dt className="inline text-muted">Modell: </dt>
                        <dd className="inline">{item.model}</dd>
                      </div>
                    )}
                    {params_.map(([key, value]) => (
                      <div key={key}>
                        <dt className="inline text-muted">{key}: </dt>
                        <dd className="inline">
                          {Array.isArray(value) ? value.join(", ") : typeof value === "string" ? value : JSON.stringify(value)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>

              <div className="flex flex-col gap-3">
                {item.prompt && <CopyButton text={item.prompt} label="Prompt kopieren" size="lg" iconRight className="w-full !rounded-2xl" />}
                {isAdmin && (
                  <Link href={`/studio?remix=${item.id}`} className="btn btn-gradient w-full justify-between !rounded-2xl !px-5 !py-3 !text-base">
                    Ergänzen / Remixen <WandSparkles className="h-5 w-5" />
                  </Link>
                )}
                {file && (
                  <a href={`${file}&download=1`} className="btn btn-glass w-full justify-between !rounded-2xl !px-5 !py-3 !text-base">
                    Download <Download className="h-5 w-5" />
                  </a>
                )}
                {!file && directAudio && (
                  <a href={directAudio} download className="btn btn-glass w-full justify-between !rounded-2xl !px-5 !py-3 !text-base">
                    Download <Download className="h-5 w-5" />
                  </a>
                )}
                {item.external_url && !directAudio && (
                  <a
                    href={item.external_url}
                    target="_blank"
                    rel="noopener"
                    className="btn btn-glass w-full justify-between !rounded-2xl !px-5 !py-3 !text-base"
                  >
                    {isMusic && service ? `Auf ${service} anhören` : "Link öffnen"} <ExternalLink className="h-5 w-5" />
                  </a>
                )}
              </div>

              {isAdmin && (
                <div className="flex flex-col gap-4 border-t border-line pt-4">
                  <div className="flex flex-wrap gap-2">
                    <Link href={`/admin/${item.id}`} className="btn btn-glass btn-sm">
                      <Pencil className="h-3.5 w-3.5" /> Bearbeiten
                    </Link>
                    <FavoriteButton itemId={item.id} initial={item.is_featured} withLabel className="btn btn-glass btn-sm" />
                  </div>
                  <CollectionPicker itemId={item.id} collections={collections} selected={selected} />
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>

      {item.lyrics && (
        <section className="glass rounded-[24px] p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">Songtext</h2>
            <CopyButton text={item.lyrics} />
          </div>
          <div className="whitespace-pre-line text-[15px] leading-relaxed sm:columns-2 sm:gap-10">{item.lyrics}</div>
        </section>
      )}

      {dataText && (
        <section className="glass rounded-[24px] p-6">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">Daten</h2>
            <CopyButton text={dataText} />
          </div>
          <pre className="scroll-thin max-h-[60vh] overflow-auto whitespace-pre-wrap break-words font-mono text-xs leading-relaxed">
            {dataText}
          </pre>
        </section>
      )}

      <VersionTree family={family} currentId={item.id} isAdmin={isAdmin} />
    </div>
  );
}
