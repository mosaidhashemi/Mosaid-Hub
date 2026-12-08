import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/brand";
import { createPublicClient } from "@/lib/supabase/public";

// Stündlich neu erzeugen (neue Einträge erscheinen ohne neues Deployment)
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const supabase = createPublicClient();
  const [{ data: items }, { data: collections }] = await Promise.all([
    supabase.from("items").select("slug,updated_at").eq("is_public", true).order("updated_at", { ascending: false }).limit(5000),
    supabase.from("collections").select("slug,updated_at").eq("is_public", true).limit(1000),
  ]);
  const latest = items?.[0]?.updated_at ? new Date(items[0].updated_at) : new Date();

  return [
    { url: `${SITE_URL}/`, lastModified: latest, changeFrequency: "daily", priority: 1 },
    ...["prompt", "image", "video", "music", "skill", "repo"].map((type) => ({
      url: `${SITE_URL}/?type=${type}`,
      lastModified: latest,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
    { url: `${SITE_URL}/sammlungen`, lastModified: latest, changeFrequency: "weekly", priority: 0.6 },
    { url: `${SITE_URL}/stack`, lastModified: latest, changeFrequency: "weekly", priority: 0.7 },
    ...(collections ?? []).map((c) => ({
      url: `${SITE_URL}/sammlungen/${c.slug}`,
      lastModified: new Date(c.updated_at),
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
    ...(items ?? []).map((item) => ({
      url: `${SITE_URL}/eintrag/${item.slug}`,
      lastModified: new Date(item.updated_at),
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    { url: `${SITE_URL}/ki-hinweis`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE_URL}/impressum`, changeFrequency: "yearly", priority: 0.1 },
    { url: `${SITE_URL}/datenschutz`, changeFrequency: "yearly", priority: 0.1 },
  ];
}
