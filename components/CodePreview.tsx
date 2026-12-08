import { GitFork, Puzzle, Star } from "lucide-react";
import { LANGUAGE_COLORS } from "@/lib/github";
import { repoDataOf as repoData } from "@/lib/repo-data";
import { splitFrontmatter } from "@/lib/skill";
import type { Item } from "@/lib/types";

export function formatCount(value: number) {
  return value >= 1000 ? `${(value / 1000).toFixed(value >= 10000 ? 0 : 1).replace(".", ",")}k` : String(value);
}

export function LanguageDot({ language }: { language: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="h-2.5 w-2.5 rounded-full" style={{ background: LANGUAGE_COLORS[language] ?? "#8b949e" }} />
      {language}
    </span>
  );
}

/** Vorschau eines Repos im GitHub-Stil. */
export function RepoPreview({ item, big = false }: { item: Item; big?: boolean }) {
  const repo = repoData(item);
  return (
    <div className={`card-text relative flex h-full w-full flex-col justify-between overflow-hidden ${big ? "p-10" : "px-5 pb-4 pt-12"}`}>
      <div className="min-w-0">
        <p className={`truncate font-mono ${big ? "text-2xl" : "text-sm"} text-accent`}>{repo?.full_name ?? item.title}</p>
        {item.description && (
          <p className={`mt-2 text-text/85 ${big ? "line-clamp-4 text-lg" : "line-clamp-3 text-[13px] leading-snug"}`}>
            {item.description}
          </p>
        )}
      </div>
      {repo && (
        <div className={`flex flex-wrap items-center gap-4 text-muted ${big ? "text-base" : "text-xs"}`}>
          {repo.language && <LanguageDot language={repo.language} />}
          <span className="inline-flex items-center gap-1">
            <Star className="h-3.5 w-3.5" /> {formatCount(repo.stars)}
          </span>
          <span className="inline-flex items-center gap-1">
            <GitFork className="h-3.5 w-3.5" /> {formatCount(repo.forks)}
          </span>
          {repo.license && <span>{repo.license}</span>}
        </div>
      )}
    </div>
  );
}

/** Vorschau eines Skills: Name aus der SKILL.md und Beschreibung. */
export function SkillPreview({ item, big = false }: { item: Item; big?: boolean }) {
  const { meta } = splitFrontmatter(item.body_md);
  const name = typeof meta.name === "string" ? meta.name : item.slug;
  const description = item.description || (typeof meta.description === "string" ? meta.description : "");
  return (
    <div className={`card-text relative flex h-full w-full flex-col overflow-hidden ${big ? "p-10" : "px-5 pb-5 pt-12"}`}>
      <Puzzle
        className={`absolute -right-3 -top-3 ${big ? "h-48 w-48" : "h-28 w-28"} text-accent opacity-[0.12]`}
        strokeWidth={1.3}
        aria-hidden
      />
      <p className={`relative font-mono text-accent ${big ? "text-xl" : "text-xs"}`}>
        {name}/<span className="text-muted">SKILL.md</span>
      </p>
      {description && (
        <p className={`relative mt-2 text-text/85 ${big ? "line-clamp-5 text-lg" : "line-clamp-4 text-[13px] leading-snug"}`}>
          {description}
        </p>
      )}
      <span className="card-text-fade pointer-events-none absolute inset-x-0 bottom-0 h-10" />
    </div>
  );
}
