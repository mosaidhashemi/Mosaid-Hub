import type { SupabaseClient } from "@supabase/supabase-js";

export const CREATOR_KINDS = ["stimme", "influencer", "youtube"] as const;
export type CreatorKind = (typeof CREATOR_KINDS)[number];

export const KIND_LABELS: Record<CreatorKind, { singular: string; plural: string; color: string }> = {
  stimme: { singular: "Stimme", plural: "Stimmen", color: "#a78bfa" },
  influencer: { singular: "Influencer", plural: "Influencer", color: "#f472b6" },
  youtube: { singular: "YouTube", plural: "YouTube", color: "#ef4444" },
};

export function isCreatorKind(value: unknown): value is CreatorKind {
  return typeof value === "string" && (CREATOR_KINDS as readonly string[]).includes(value);
}

export type Niche = { id: string; name: string; color: string; emoji: string | null; sort: number; created_at: string };

export type Creator = {
  id: string;
  kind: CreatorKind;
  name: string;
  url: string | null;
  platform: string | null;
  niche_id: string | null;
  note: string | null;
  thumb_url: string | null;
  audio_path: string | null;
  audio_mime: string | null;
  is_favorite: boolean;
  sort: number;
  created_at: string;
  updated_at: string;
};

export const CREATOR_COLUMNS =
  "id,kind,name,url,platform,niche_id,note,thumb_url,audio_path,audio_mime,is_favorite,sort,created_at,updated_at";

/** Farben zur Auswahl für Nischen. */
export const NICHE_COLORS = [
  "#38bdf8",
  "#a78bfa",
  "#f472b6",
  "#f59e0b",
  "#22c55e",
  "#ef4444",
  "#14b8a6",
  "#6366f1",
  "#eab308",
  "#fb923c",
];

export const STARTER_NICHES: Pick<Niche, "name" | "color" | "emoji" | "sort">[] = [
  { name: "KI & Tech", color: "#38bdf8", emoji: "🤖", sort: 0 },
  { name: "Business & Marketing", color: "#f59e0b", emoji: "💼", sort: 1 },
  { name: "Kreativ & Design", color: "#a78bfa", emoji: "🎨", sort: 2 },
  { name: "Musik & Audio", color: "#22c55e", emoji: "🎵", sort: 3 },
  { name: "Lifestyle & Reisen", color: "#f472b6", emoji: "✈️", sort: 4 },
  { name: "Bildung & Wissen", color: "#14b8a6", emoji: "📚", sort: 5 },
];

export type Platform = { key: string; label: string; short: string; color: string };

const PLATFORMS: (Platform & { hosts: string[] })[] = [
  { key: "youtube", label: "YouTube", short: "YT", color: "#ef4444", hosts: ["youtube.com", "youtu.be", "music.youtube.com"] },
  { key: "instagram", label: "Instagram", short: "IG", color: "#e1306c", hosts: ["instagram.com"] },
  { key: "tiktok", label: "TikTok", short: "TT", color: "#111827", hosts: ["tiktok.com"] },
  { key: "x", label: "X", short: "X", color: "#0f172a", hosts: ["x.com", "twitter.com"] },
  { key: "linkedin", label: "LinkedIn", short: "in", color: "#0a66c2", hosts: ["linkedin.com"] },
  { key: "facebook", label: "Facebook", short: "f", color: "#1877f2", hosts: ["facebook.com", "fb.com"] },
  { key: "twitch", label: "Twitch", short: "TW", color: "#9146ff", hosts: ["twitch.tv"] },
  { key: "spotify", label: "Spotify", short: "SP", color: "#1db954", hosts: ["open.spotify.com", "spotify.com"] },
  { key: "soundcloud", label: "SoundCloud", short: "SC", color: "#ff5500", hosts: ["soundcloud.com"] },
  { key: "elevenlabs", label: "ElevenLabs", short: "11", color: "#111111", hosts: ["elevenlabs.io"] },
  { key: "threads", label: "Threads", short: "@", color: "#111111", hosts: ["threads.net", "threads.com"] },
];

const WEBSITE: Platform = { key: "website", label: "Website", short: "WWW", color: "#64748b" };

function hostOf(url: string | null | undefined) {
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^(www|m)\./, "");
  } catch {
    return null;
  }
}

/** Plattform eines Links (für Farbe und Kürzel). */
export function platformOf(url: string | null | undefined, key?: string | null): Platform | null {
  if (key) {
    const known = PLATFORMS.find((p) => p.key === key);
    if (known) return known;
  }
  const host = hostOf(url);
  if (!host) return null;
  return PLATFORMS.find((p) => p.hosts.some((h) => host === h || host.endsWith(`.${h}`))) ?? WEBSITE;
}

/** Art aus dem Link erraten: YouTube-Link → YouTube, Stimmen-Dienste/Audio → Stimme, sonst Influencer. */
export function guessKind(url: string): CreatorKind {
  const platform = platformOf(url);
  if (platform?.key === "youtube") return "youtube";
  if (platform?.key === "elevenlabs" || /\.(mp3|wav|m4a|ogg)(\?|$)/i.test(url)) return "stimme";
  return "influencer";
}

/** Name aus dem Link erraten, z. B. instagram.com/xyz → @xyz, youtube.com/@abc → @abc. */
export function guessName(url: string): string {
  try {
    const parsed = new URL(url);
    const parts = parsed.pathname.split("/").filter(Boolean);
    const handle = parts.find((p) => p.startsWith("@"));
    if (handle) return decodeURIComponent(handle);
    const platform = platformOf(url);
    if (platform && ["instagram", "tiktok", "x", "threads", "twitch"].includes(platform.key) && parts[0]) {
      return `@${decodeURIComponent(parts[0])}`;
    }
    if (platform?.key === "linkedin" && parts[1]) return decodeURIComponent(parts[1]);
    if (platform?.key === "youtube" && (parts[0] === "c" || parts[0] === "user") && parts[1]) return decodeURIComponent(parts[1]);
    return parsed.hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export async function listNiches(supabase: SupabaseClient) {
  const { data, error } = await supabase.from("niches").select("id,name,color,emoji,sort,created_at").order("sort").order("name");
  if (error) throw new Error(error.message);
  return (data ?? []) as Niche[];
}

export async function listCreators(supabase: SupabaseClient) {
  const { data, error } = await supabase
    .from("creators")
    .select(CREATOR_COLUMNS)
    .order("is_favorite", { ascending: false })
    .order("sort")
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as Creator[];
}
