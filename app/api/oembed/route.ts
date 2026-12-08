import type { NextRequest } from "next/server";

/**
 * Holt Titel, Kanal und Vorschaubild zu einem Link (oEmbed) – nur für bekannte Dienste.
 * GET /api/oembed?url=https://www.youtube.com/watch?v=…
 */
const PROVIDERS: { name: string; hosts: string[]; endpoint: (url: string) => string }[] = [
  {
    name: "YouTube",
    hosts: ["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be", "music.youtube.com"],
    endpoint: (url) => `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`,
  },
  {
    name: "Vimeo",
    hosts: ["vimeo.com", "www.vimeo.com", "player.vimeo.com"],
    endpoint: (url) => `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(url)}`,
  },
  {
    name: "Spotify",
    hosts: ["open.spotify.com"],
    endpoint: (url) => `https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`,
  },
  {
    name: "SoundCloud",
    hosts: ["soundcloud.com", "www.soundcloud.com", "m.soundcloud.com", "on.soundcloud.com"],
    endpoint: (url) => `https://soundcloud.com/oembed?format=json&url=${encodeURIComponent(url)}`,
  },
];

type OEmbed = { title?: string; author_name?: string; thumbnail_url?: string };

export async function GET(request: NextRequest) {
  const url = request.nextUrl.searchParams.get("url") ?? "";
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return Response.json({ error: "Ungültiger Link." }, { status: 400 });
  }
  const provider = PROVIDERS.find((p) => p.hosts.includes(parsed.hostname));
  if (!provider || !/^https?:$/.test(parsed.protocol)) {
    return Response.json({ error: "Dieser Dienst wird nicht automatisch erkannt." }, { status: 404 });
  }

  try {
    const response = await fetch(provider.endpoint(parsed.toString()), {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(6000),
      next: { revalidate: 86400 },
    });
    if (!response.ok) {
      return Response.json({ error: "Link nicht gefunden oder privat." }, { status: 404 });
    }
    const data = (await response.json()) as OEmbed;
    return Response.json(
      {
        provider: provider.name,
        title: data.title ?? null,
        author: data.author_name ?? null,
        thumbnail: data.thumbnail_url?.startsWith("https://") ? data.thumbnail_url : null,
      },
      { headers: { "Cache-Control": "public, max-age=3600" } },
    );
  } catch {
    return Response.json({ error: "Dienst nicht erreichbar." }, { status: 502 });
  }
}
