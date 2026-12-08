import { repoDataOf } from "@/lib/repo-data";
import { SITE_URL } from "@/lib/brand";
import { isImageMime, itemFileUrl, itemThumbUrl, videoEmbedUrl, videoThumbnail } from "@/lib/media";
import type { Item } from "@/lib/types";

const absolute = (url: string | null | undefined) => (url ? (url.startsWith("/") ? `${SITE_URL}${url}` : url) : undefined);

/** Strukturierte Daten (schema.org) für einen öffentlichen Eintrag. */
export function itemJsonLd(item: Item, authorName: string | null | undefined) {
  const url = `${SITE_URL}/eintrag/${item.slug}`;
  const thumb = absolute(itemThumbUrl(item) ?? videoThumbnail(item.external_url));
  const file = absolute(itemFileUrl(item));
  const base = {
    "@context": "https://schema.org",
    name: item.title,
    description: item.description || item.prompt?.slice(0, 300) || undefined,
    url,
    dateCreated: item.created_at,
    dateModified: item.updated_at,
    keywords: item.tags.length ? item.tags.join(", ") : undefined,
    inLanguage: "de",
    ...(authorName ? { author: { "@type": "Person", name: authorName } } : {}),
  };

  switch (item.type) {
    case "video":
      return {
        ...base,
        "@type": "VideoObject",
        uploadDate: item.created_at,
        thumbnailUrl: thumb ?? `${url}/opengraph-image`,
        ...(file ? { contentUrl: file } : {}),
        ...(videoEmbedUrl(item.external_url) ? { embedUrl: videoEmbedUrl(item.external_url) } : {}),
      };
    case "music":
      return { ...base, "@type": "MusicRecording", ...(thumb ? { image: thumb } : {}) };
    case "image":
      return {
        ...base,
        "@type": "ImageObject",
        contentUrl: file && isImageMime(item.file_mime) ? file : thumb,
        ...(thumb ? { thumbnailUrl: thumb } : {}),
      };
    case "repo":
    case "skill": {
      const repo = repoDataOf(item);
      return {
        ...base,
        "@type": "SoftwareSourceCode",
        ...(item.external_url ? { codeRepository: item.external_url } : {}),
        ...(repo?.language ? { programmingLanguage: repo.language } : {}),
        ...(repo?.license ? { license: repo.license } : {}),
      };
    }
    default:
      return { ...base, "@type": "CreativeWork", ...(thumb ? { image: thumb } : {}) };
  }
}

/** JSON sicher in ein <script> schreiben (kein vorzeitiges </script>). */
export function jsonLdScript(data: unknown) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
