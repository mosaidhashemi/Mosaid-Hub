import { Download, ExternalLink, GitFork, Globe, Star } from "lucide-react";
import { formatCount, LanguageDot } from "@/components/CodePreview";
import { CopyButton } from "@/components/CopyButton";
import { cloneCommand, parseGitHubUrl, skillsAddCommand } from "@/lib/github";
import { itemFileUrl } from "@/lib/media";
import { repoDataOf as repoData } from "@/lib/repo-data";
import { DEFAULT_SKILL_TOOLS, skillFolderName, splitFrontmatter } from "@/lib/skill";
import type { Item } from "@/lib/types";
import { formatDate } from "@/lib/utils";

function Command({ label, command }: { label: string; command: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm text-muted">{label}</span>
      <div className="flex items-start gap-2 rounded-xl border border-line bg-sunken p-3">
        <code className="min-w-0 flex-1 break-all font-mono text-[13px] leading-relaxed">{command}</code>
        <CopyButton text={command} label="" className="!px-2" />
      </div>
    </div>
  );
}

const BIG_BUTTON = "btn btn-glass w-full justify-between !rounded-2xl !px-5 !py-3 !text-base";

/** Rechte Spalte der Detailseite für Skills: Installation, Download, unterstützte Tools. */
export function SkillInspector({ item }: { item: Item }) {
  const github = parseGitHubUrl(item.external_url);
  const { meta } = splitFrontmatter(item.body_md);
  const folder = skillFolderName(meta, item.slug);
  const tools = Array.isArray(item.params?.tools)
    ? (item.params.tools as unknown[]).filter((t): t is string => typeof t === "string")
    : DEFAULT_SKILL_TOOLS;
  const zip = item.body_md || (item.file_path && /zip/.test(item.file_mime ?? ""));
  const file = itemFileUrl(item);

  return (
    <>
      <h2 className="text-xl font-semibold">Skill installieren</h2>
      <div className="flex flex-col gap-4">
        {github && (
          <Command
            label="Mit der skills-CLI (Claude Code, Cursor, Codex …)"
            command={skillsAddCommand(github, typeof meta.name === "string" ? meta.name : undefined)}
          />
        )}
        <Command label="Von Hand (Claude Code): Ordner anlegen, SKILL.md hineinlegen" command={`~/.claude/skills/${folder}/SKILL.md`} />
        <p className="text-xs leading-relaxed text-muted">
          In Claude.ai: Einstellungen → Funktionen → Skills → ZIP hochladen.
        </p>
      </div>
      <div className="flex flex-col gap-3">
        {zip && (
          <a href={`/api/skills/${item.slug}/zip`} className={BIG_BUTTON}>
            Als ZIP herunterladen <Download className="h-5 w-5" />
          </a>
        )}
        {!zip && file && (
          <a href={`${file}&download=1`} className={BIG_BUTTON}>
            Download <Download className="h-5 w-5" />
          </a>
        )}
        {item.body_md && <CopyButton text={item.body_md} label="SKILL.md kopieren" size="lg" iconRight className="w-full !rounded-2xl" />}
        {item.external_url && (
          <a href={item.external_url} target="_blank" rel="noopener" className={BIG_BUTTON}>
            Auf GitHub ansehen <ExternalLink className="h-5 w-5" />
          </a>
        )}
      </div>
      {tools.length > 0 && (
        <div className="flex flex-col gap-2">
          <span className="text-sm text-muted">Läuft in</span>
          <div className="flex flex-wrap gap-1.5">
            {tools.map((tool) => (
              <span key={tool} className="chip !px-3 !py-1 text-xs">
                {tool}
              </span>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

/** Rechte Spalte der Detailseite für Repos: Kennzahlen, Klonen, Links. */
export function RepoInspector({ item }: { item: Item }) {
  const github = parseGitHubUrl(item.external_url);
  const repo = repoData(item);
  return (
    <>
      <h2 className="text-xl font-semibold">Repository</h2>
      {repo && (
        <dl className="grid grid-cols-2 gap-3 text-sm">
          <div className="glass rounded-2xl p-3">
            <dt className="text-muted">Sterne</dt>
            <dd className="mt-0.5 inline-flex items-center gap-1 text-lg font-semibold">
              <Star className="h-4 w-4 text-amber-300" /> {formatCount(repo.stars)}
            </dd>
          </div>
          <div className="glass rounded-2xl p-3">
            <dt className="text-muted">Forks</dt>
            <dd className="mt-0.5 inline-flex items-center gap-1 text-lg font-semibold">
              <GitFork className="h-4 w-4" /> {formatCount(repo.forks)}
            </dd>
          </div>
          {repo.language && (
            <div>
              <dt className="text-muted">Sprache</dt>
              <dd>
                <LanguageDot language={repo.language} />
              </dd>
            </div>
          )}
          {repo.license && (
            <div>
              <dt className="text-muted">Lizenz</dt>
              <dd>{repo.license}</dd>
            </div>
          )}
          {repo.pushed_at && (
            <div className="col-span-2">
              <dt className="text-muted">Zuletzt aktualisiert</dt>
              <dd>
                {formatDate(repo.pushed_at)}
                {repo.archived ? " · archiviert" : ""}
              </dd>
            </div>
          )}
        </dl>
      )}
      {github && <Command label="Klonen" command={cloneCommand(github)} />}
      <div className="flex flex-col gap-3">
        {item.external_url && (
          <a href={item.external_url} target="_blank" rel="noopener" className={BIG_BUTTON}>
            Auf GitHub öffnen <ExternalLink className="h-5 w-5" />
          </a>
        )}
        {repo?.homepage && (
          <a href={repo.homepage} target="_blank" rel="noopener" className={BIG_BUTTON}>
            Website / Demo <Globe className="h-5 w-5" />
          </a>
        )}
      </div>
    </>
  );
}
