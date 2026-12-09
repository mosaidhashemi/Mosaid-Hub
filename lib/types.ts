export const ITEM_TYPES = ["prompt", "image", "video", "music", "skill", "repo", "data"] as const;
export type ItemType = (typeof ITEM_TYPES)[number];

export const TYPE_LABELS: Record<ItemType, { singular: string; plural: string }> = {
  prompt: { singular: "Prompt", plural: "Prompts" },
  image: { singular: "Bild", plural: "Bilder" },
  video: { singular: "Video", plural: "Videos" },
  music: { singular: "Song", plural: "Musik" },
  skill: { singular: "Skill", plural: "Skills" },
  repo: { singular: "Repo", plural: "Repos" },
  data: { singular: "Daten", plural: "Daten" },
};

export function isItemType(value: unknown): value is ItemType {
  return typeof value === "string" && (ITEM_TYPES as readonly string[]).includes(value);
}

export type Item = {
  id: string;
  type: ItemType;
  title: string;
  slug: string;
  description: string | null;
  prompt: string | null;
  negative_prompt: string | null;
  model: string | null;
  params: Record<string, unknown>;
  data: unknown;
  lyrics: string | null;
  body_md: string | null;
  ai_generated: boolean;
  file_path: string | null;
  file_mime: string | null;
  thumb_path: string | null;
  external_url: string | null;
  tags: string[];
  is_public: boolean;
  is_featured: boolean;
  parent_id: string | null;
  created_at: string;
  updated_at: string;
};

export const ITEM_COLUMNS =
  "id,type,title,slug,description,prompt,negative_prompt,model,params,data,lyrics,body_md,ai_generated,file_path,file_mime,thumb_path,external_url,tags,is_public,is_featured,parent_id,created_at,updated_at";

export type Collection = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  is_public: boolean;
  created_at: string;
  updated_at: string;
};

export type CollectionWithItems = Collection & { items: Item[] };

export type ProfileLink = { label: string; url: string };

/** Angaben für das Impressum (§ 5 DDG, § 18 MStV) */
export type LegalInfo = {
  name?: string;
  company?: string;
  street?: string;
  zip_city?: string;
  country?: string;
  email?: string;
  phone?: string;
  vat_id?: string;
  w_idnr?: string;
  responsible?: string;
  /** Private, nicht-kommerzielle Website (angepasste Rechtstexte) */
  private?: boolean;
};

export type Profile = {
  id: number;
  name: string;
  tagline: string | null;
  bio: string | null;
  avatar_path: string | null;
  intro_video_path: string | null;
  intro_video_url: string | null;
  /** Intro-Video ist KI-generiert (wird gekennzeichnet) */
  intro_video_ai: boolean;
  links: ProfileLink[];
  legal: LegalInfo;
  github_username: string | null;
  updated_at: string;
};
