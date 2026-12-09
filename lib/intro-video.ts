import { directVideoUrl, profileMediaUrl, videoEmbedUrl } from "@/lib/media";
import type { Profile } from "@/lib/types";

/** Mitgeliefertes Intro-Video (public/video) und sein Vorschaubild */
export const INTRO_VIDEO = "/video/intro.mp4";
export const INTRO_POSTER = "/video/intro-poster.jpg";

/** Quelle des Intro-Videos: hochgeladene Datei, direkter Videolink oder YouTube/Vimeo. */
export function introVideoSource(profile: Profile | null) {
  if (!profile) return null;
  if (profile.intro_video_path) return { kind: "file" as const, src: profileMediaUrl("video", profile.updated_at) };
  const direct = directVideoUrl(profile.intro_video_url);
  if (direct) return { kind: "file" as const, src: direct };
  const embed = videoEmbedUrl(profile.intro_video_url);
  if (embed) return { kind: "embed" as const, src: embed };
  return null;
}

/** Vorschaubild für das mitgelieferte Video */
export function introPoster(profile: Profile | null) {
  return profile?.intro_video_url === INTRO_VIDEO && !profile.intro_video_path ? INTRO_POSTER : undefined;
}
