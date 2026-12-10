import type { SupabaseClient } from "@supabase/supabase-js";

export const BOOKMARK_KINDS = ["website", "tool", "wissen"] as const;
export type BookmarkKind = (typeof BOOKMARK_KINDS)[number];

export const BOOKMARK_KIND_LABELS: Record<BookmarkKind, { singular: string; plural: string; color: string }> = {
  website: { singular: "Website", plural: "Websites", color: "#38bdf8" },
  tool: { singular: "Tool", plural: "Tools", color: "#f59e0b" },
  wissen: { singular: "Wissen", plural: "Wissen", color: "#22c55e" },
};

export function isBookmarkKind(value: unknown): value is BookmarkKind {
  return typeof value === "string" && (BOOKMARK_KINDS as readonly string[]).includes(value);
}

export type LinkCategory = { id: string; name: string; color: string; emoji: string | null; sort: number; created_at: string };

export type Bookmark = {
  id: string;
  kind: BookmarkKind;
  url: string;
  title: string;
  description: string | null;
  note: string | null;
  image_url: string | null;
  favicon_url: string | null;
  category_id: string | null;
  is_favorite: boolean;
  created_at: string;
  updated_at: string;
};

export const BOOKMARK_COLUMNS =
  "id,kind,url,title,description,note,image_url,favicon_url,category_id,is_favorite,created_at,updated_at";

export const STARTER_CATEGORIES: Pick<LinkCategory, "name" | "color" | "emoji" | "sort">[] = [
  { name: "KI & Automatisierung", color: "#38bdf8", emoji: "🤖", sort: 0 },
  { name: "Design & Bilder", color: "#a78bfa", emoji: "🎨", sort: 1 },
  { name: "Video & Audio", color: "#f472b6", emoji: "🎬", sort: 2 },
  { name: "Marketing & Business", color: "#f59e0b", emoji: "📈", sort: 3 },
  { name: "Entwicklung", color: "#6366f1", emoji: "💻", sort: 4 },
  { name: "Lernen & Wissen", color: "#22c55e", emoji: "📚", sort: 5 },
  { name: "Produktivität", color: "#14b8a6", emoji: "⚡", sort: 6 },
  { name: "Inspiration", color: "#fb923c", emoji: "✨", sort: 7 },
];

/** Domain ohne www, z. B. „notion.so“ */
export function domainOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** Art aus Link und Titel erraten: Doku/Blog/Kurs → Wissen, App/Generator/KI → Tool, sonst Website. */
export function guessBookmarkKind(url: string, title = ""): BookmarkKind {
  const text = `${url} ${title}`.toLowerCase();
  if (/(docs\.|\/docs|wiki|blog|medium\.com|substack|guide|tutorial|course|kurs|learn|academy|paper|arxiv|artikel|news)/.test(text)) {
    return "wissen";
  }
  if (/(app\.|\/app|tool|generator|\.ai\b|ai\b|studio|editor|converter|dashboard|login)/.test(text)) return "tool";
  return "website";
}

export async function listLinkCategories(supabase: SupabaseClient) {
  const { data, error } = await supabase.from("link_categories").select("id,name,color,emoji,sort,created_at").order("sort").order("name");
  if (error) throw new Error(error.message);
  return (data ?? []) as LinkCategory[];
}

export async function listBookmarks(supabase: SupabaseClient) {
  const { data, error } = await supabase
    .from("bookmarks")
    .select(BOOKMARK_COLUMNS)
    .order("is_favorite", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as Bookmark[];
}
