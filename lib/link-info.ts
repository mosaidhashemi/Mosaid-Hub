"use client";

import { parseGitHubUrl, rawSkillUrl, type GitHubRef, type RepoData } from "@/lib/github";

export type LinkInfo = { provider: string; title: string | null; author: string | null; thumbnail: string | null };

/** Titel, Kanal und Vorschaubild zu einem YouTube-/Vimeo-/Spotify-/SoundCloud-Link (über /api/oembed). */
export async function fetchLinkInfo(url: string): Promise<LinkInfo | null> {
  const trimmed = url.trim();
  if (!/^https?:\/\//.test(trimmed)) return null;
  try {
    const response = await fetch(`/api/oembed?url=${encodeURIComponent(trimmed)}`);
    if (!response.ok) return null;
    return (await response.json()) as LinkInfo;
  } catch {
    return null;
  }
}

/** SKILL.md von einem GitHub-Link laden (Ordner, Datei oder Repo). Läuft im Browser. */
export async function fetchSkillMarkdown(url: string): Promise<string> {
  const ref = parseGitHubUrl(url);
  if (!ref) throw new Error("Bitte einen GitHub-Link einfügen, z. B. https://github.com/anthropics/skills/tree/main/skills/pdf");
  const response = await fetch(rawSkillUrl(ref));
  if (!response.ok) throw new Error("Keine SKILL.md unter diesem Link gefunden.");
  return response.text();
}

type GitHubRepoResponse = {
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  homepage: string | null;
  stargazers_count: number;
  forks_count: number;
  language: string | null;
  license: { spdx_id: string | null; name: string } | null;
  topics?: string[];
  pushed_at: string | null;
  archived: boolean;
  fork: boolean;
  private: boolean;
};

export type GitHubRepo = {
  name: string;
  description: string | null;
  url: string;
  topics: string[];
  fork: boolean;
  data: RepoData;
};

function toRepo(r: GitHubRepoResponse): GitHubRepo {
  return {
    name: r.name,
    description: r.description,
    url: r.html_url,
    topics: r.topics ?? [],
    fork: r.fork,
    data: {
      full_name: r.full_name,
      stars: r.stargazers_count,
      forks: r.forks_count,
      language: r.language,
      license: r.license?.spdx_id && r.license.spdx_id !== "NOASSERTION" ? r.license.spdx_id : (r.license?.name ?? null),
      homepage: r.homepage || null,
      pushed_at: r.pushed_at,
      archived: r.archived,
    },
  };
}

async function github<T>(path: string, accept = "application/vnd.github+json"): Promise<T> {
  const response = await fetch(`https://api.github.com${path}`, { headers: { Accept: accept } });
  if (response.status === 403 || response.status === 429) {
    throw new Error("GitHub-Limit erreicht (60 Anfragen pro Stunde ohne Anmeldung). Bitte später erneut versuchen.");
  }
  if (response.status === 404) throw new Error("Bei GitHub nicht gefunden.");
  if (!response.ok) throw new Error(`GitHub antwortet mit Fehler ${response.status}.`);
  return (accept.includes("raw") ? await response.text() : await response.json()) as T;
}

/** Öffentliche Repos eines GitHub-Kontos (neueste zuerst). Läuft im Browser mit dessen Kontingent. */
export async function fetchUserRepos(username: string): Promise<GitHubRepo[]> {
  const user = username.trim().replace(/^@/, "");
  if (!/^[A-Za-z0-9-]{1,39}$/.test(user)) throw new Error("Bitte einen gültigen GitHub-Nutzernamen eingeben.");
  const list = await github<GitHubRepoResponse[]>(`/users/${user}/repos?per_page=100&sort=pushed&type=owner`);
  return list.filter((r) => !r.private).map(toRepo);
}

export async function fetchRepo(ref: GitHubRef): Promise<GitHubRepo> {
  return toRepo(await github<GitHubRepoResponse>(`/repos/${ref.owner}/${ref.repo}`));
}

/** README eines Repos als Markdown (leer, wenn keine vorhanden). */
export async function fetchReadme(ref: GitHubRef): Promise<string> {
  try {
    return await github<string>(`/repos/${ref.owner}/${ref.repo}/readme`, "application/vnd.github.raw+json");
  } catch (error) {
    if ((error as Error).message === "Bei GitHub nicht gefunden.") return "";
    throw error;
  }
}
