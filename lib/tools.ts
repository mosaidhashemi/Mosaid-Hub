import type { SupabaseClient } from "@supabase/supabase-js";

/** Ein Werkzeug im „KI-Stack“. */
export type Tool = {
  id: string;
  slug: string;
  name: string;
  category: string;
  description: string | null;
  use_case: string | null;
  website_url: string;
  affiliate_url: string | null;
  pricing: string | null;
  rating: number | null;
  logo_url: string | null;
  is_public: boolean;
  sort: number;
  clicks: number;
  created_at: string;
  updated_at: string;
};

export const TOOL_COLUMNS =
  "id,slug,name,category,description,use_case,website_url,affiliate_url,pricing,rating,logo_url,is_public,sort,clicks,created_at,updated_at";

export const TOOL_CATEGORIES = [
  "Text & Chat",
  "Bild",
  "Video",
  "Musik & Audio",
  "Code",
  "Automatisierung",
  "Design",
  "Sonstiges",
];

export async function listTools(supabase: SupabaseClient) {
  const { data, error } = await supabase
    .from("tools")
    .select(TOOL_COLUMNS)
    .order("category")
    .order("sort")
    .order("name");
  if (error) throw new Error(error.message);
  return (data ?? []) as Tool[];
}

/** Werkzeuge nach Kategorie gruppiert, in der Reihenfolge von TOOL_CATEGORIES. */
export function groupTools(tools: Tool[]) {
  const groups = new Map<string, Tool[]>();
  for (const tool of tools) groups.set(tool.category, [...(groups.get(tool.category) ?? []), tool]);
  const order = (name: string) => {
    const index = TOOL_CATEGORIES.indexOf(name);
    return index === -1 ? TOOL_CATEGORIES.length : index;
  };
  return Array.from(groups.entries()).sort((a, b) => order(a[0]) - order(b[0]) || a[0].localeCompare(b[0]));
}

/** Passendes öffentliches Werkzeug zu einem Modellnamen (z. B. „Midjourney v7“ → Midjourney). */
export async function toolForModel(supabase: SupabaseClient, model: string) {
  const { data } = await supabase.from("tools").select("slug,name").eq("is_public", true).limit(200);
  const name = model.toLowerCase();
  return ((data ?? []) as Pick<Tool, "slug" | "name">[]).find((t) => name.startsWith(t.name.toLowerCase())) ?? null;
}

/** Startliste zum Übernehmen (privat, damit du sie erst prüfst und ergänzt). */
export const STARTER_TOOLS: Pick<Tool, "slug" | "name" | "category" | "description" | "website_url">[] = [
  { slug: "claude", name: "Claude", category: "Text & Chat", description: "KI-Assistent von Anthropic für Texte, Analyse und Code.", website_url: "https://claude.ai" },
  { slug: "chatgpt", name: "ChatGPT", category: "Text & Chat", description: "KI-Assistent von OpenAI.", website_url: "https://chatgpt.com" },
  { slug: "midjourney", name: "Midjourney", category: "Bild", description: "Bildgenerator mit starkem künstlerischem Stil.", website_url: "https://www.midjourney.com" },
  { slug: "krea", name: "Krea", category: "Bild", description: "Bild- und Videogenerierung, Echtzeit-Editor und Upscaler.", website_url: "https://www.krea.ai" },
  { slug: "kling", name: "Kling", category: "Video", description: "KI-Videogenerator für Text- und Bild-zu-Video.", website_url: "https://klingai.com" },
  { slug: "rea-video", name: "Rea Video", category: "Video", description: "Zerlegt Videos im Browser Shot für Shot und schreibt Prompts für KI-Video.", website_url: "https://reavideo.video" },
  { slug: "runway", name: "Runway", category: "Video", description: "KI-Video-Werkzeuge für Generierung und Bearbeitung.", website_url: "https://runwayml.com" },
  { slug: "suno", name: "Suno", category: "Musik & Audio", description: "KI-Musikgenerator für komplette Songs.", website_url: "https://suno.com" },
  { slug: "elevenlabs", name: "ElevenLabs", category: "Musik & Audio", description: "KI-Stimmen, Vertonung und Sprachausgabe.", website_url: "https://elevenlabs.io" },
  { slug: "cursor", name: "Cursor", category: "Code", description: "Code-Editor mit eingebauter KI.", website_url: "https://cursor.com" },
  { slug: "n8n", name: "n8n", category: "Automatisierung", description: "Workflows und KI-Agenten automatisieren (auch selbst gehostet).", website_url: "https://n8n.io" },
  { slug: "make", name: "Make", category: "Automatisierung", description: "Visuelle Automatisierung zwischen Apps.", website_url: "https://www.make.com" },
  { slug: "canva", name: "Canva", category: "Design", description: "Design-Plattform mit KI-Funktionen.", website_url: "https://www.canva.com" },
];
