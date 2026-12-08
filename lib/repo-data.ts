import type { RepoData } from "@/lib/github";
import type { Item } from "@/lib/types";

/** Repo-Kennzahlen aus items.data (oder null, wenn keine vorhanden). */
export function repoDataOf(item: Pick<Item, "data">): RepoData | null {
  const data = item.data as Partial<RepoData> | null;
  if (!data || typeof data !== "object" || typeof data.full_name !== "string") return null;
  return {
    full_name: data.full_name,
    stars: Number(data.stars ?? 0),
    forks: Number(data.forks ?? 0),
    language: data.language ?? null,
    license: data.license ?? null,
    homepage: data.homepage ?? null,
    pushed_at: data.pushed_at ?? null,
    archived: Boolean(data.archived),
  };
}
