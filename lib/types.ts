export const ITEM_TYPES = ["prompt", "image", "video", "data"] as const;
export type ItemType = (typeof ITEM_TYPES)[number];

export const TYPE_LABELS: Record<ItemType, { singular: string; plural: string }> = {
  prompt: { singular: "Prompt", plural: "Prompts" },
  image: { singular: "Bild", plural: "Bilder" },
  video: { singular: "Video", plural: "Videos" },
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
  file_path: string | null;
  file_mime: string | null;
  thumb_path: string | null;
  external_url: string | null;
  tags: string[];
  is_public: boolean;
  is_featured: boolean;
  created_at: string;
  updated_at: string;
};

export const ITEM_COLUMNS =
  "id,type,title,slug,description,prompt,negative_prompt,model,params,data,file_path,file_mime,thumb_path,external_url,tags,is_public,is_featured,created_at,updated_at";

export type ProfileLink = { label: string; url: string };

export type Profile = {
  id: number;
  name: string;
  tagline: string | null;
  bio: string | null;
  avatar_path: string | null;
  intro_video_path: string | null;
  intro_video_url: string | null;
  links: ProfileLink[];
  updated_at: string;
};
