/** Hilfen rund um GitHub-Links (Repos und Skills). */

export type GitHubRef = { owner: string; repo: string; branch?: string; path?: string };

/** Zerlegt https://github.com/<owner>/<repo>[/tree|blob/<branch>/<pfad>] */
export function parseGitHubUrl(url: string | null | undefined): GitHubRef | null {
  if (!url) return null;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.hostname !== "github.com" && parsed.hostname !== "www.github.com") return null;
  const parts = parsed.pathname.split("/").filter(Boolean);
  if (parts.length < 2) return null;
  const [owner, repoRaw, kind, branch, ...rest] = parts;
  const repo = repoRaw.replace(/\.git$/, "");
  if (kind === "tree" || kind === "blob") {
    return { owner, repo, branch, path: rest.join("/") || undefined };
  }
  return { owner, repo };
}

/** Adresse der rohen SKILL.md zu einem GitHub-Link (Ordner oder Datei). */
export function rawSkillUrl(ref: GitHubRef): string {
  const branch = ref.branch ?? "HEAD";
  let path = ref.path ?? "";
  if (!/\.md$/i.test(path)) path = path ? `${path.replace(/\/$/, "")}/SKILL.md` : "SKILL.md";
  return `https://raw.githubusercontent.com/${ref.owner}/${ref.repo}/${branch}/${path}`;
}

/** Ordner eines Links (bei …/SKILL.md oder …/README.md ohne Dateinamen). */
function folderOf(path?: string) {
  if (!path) return "";
  return /\.[a-z0-9]+$/i.test(path) ? path.split("/").slice(0, -1).join("/") : path.replace(/\/$/, "");
}

/**
 * Install-Befehl für die skills-CLI (skills.sh), läuft für Claude Code, Cursor, Codex u. a.
 * Link auf einen Skill-Ordner → direkter Pfad; Link aufs Repo → owner/repo (+ --skill name).
 */
export function skillsAddCommand(ref: GitHubRef, skillName?: string): string {
  const folder = folderOf(ref.path);
  if (folder && ref.branch) {
    return `npx skills add https://github.com/${ref.owner}/${ref.repo}/tree/${ref.branch}/${folder}`;
  }
  return `npx skills add ${ref.owner}/${ref.repo}${skillName ? ` --skill ${skillName}` : ""}`;
}

/** Basisadressen, um relative Links/Bilder in README/SKILL.md aufzulösen. */
export function markdownBases(ref: GitHubRef) {
  const branch = ref.branch ?? "HEAD";
  const folder = folderOf(ref.path);
  const suffix = folder ? `${folder}/` : "";
  return {
    links: `https://github.com/${ref.owner}/${ref.repo}/blob/${branch}/${suffix}`,
    images: `https://raw.githubusercontent.com/${ref.owner}/${ref.repo}/${branch}/${suffix}`,
  };
}

export function cloneCommand(ref: GitHubRef): string {
  return `git clone https://github.com/${ref.owner}/${ref.repo}.git`;
}

/** Daten eines Repos, wie sie im Eintrag (items.data) gespeichert werden. */
export type RepoData = {
  full_name: string;
  stars: number;
  forks: number;
  language: string | null;
  license: string | null;
  homepage: string | null;
  pushed_at: string | null;
  archived?: boolean;
};

export const LANGUAGE_COLORS: Record<string, string> = {
  TypeScript: "#3178c6",
  JavaScript: "#f1e05a",
  Python: "#3572A5",
  Go: "#00ADD8",
  Rust: "#dea584",
  HTML: "#e34c26",
  CSS: "#563d7c",
  Shell: "#89e051",
  Swift: "#F05138",
  Java: "#b07219",
  "Jupyter Notebook": "#DA5B0B",
  PHP: "#4F5D95",
  Vue: "#41b883",
  MDX: "#fcb32c",
};
