import { parse } from "yaml";

export type SkillFrontmatter = {
  name?: string;
  description?: string;
  [key: string]: unknown;
};

/** Trennt YAML-Frontmatter (--- … ---) vom Markdown-Inhalt einer SKILL.md. */
export function splitFrontmatter(markdown: string | null | undefined): { meta: SkillFrontmatter; body: string } {
  const text = (markdown ?? "").replace(/^﻿/, "");
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { meta: {}, body: text };
  try {
    const meta = parse(match[1]);
    return { meta: meta && typeof meta === "object" ? (meta as SkillFrontmatter) : {}, body: match[2] };
  } catch {
    return { meta: {}, body: text };
  }
}

/** Ordnername für die Installation (z. B. ~/.claude/skills/<name>/SKILL.md). */
export function skillFolderName(meta: SkillFrontmatter, fallback: string) {
  const raw = typeof meta.name === "string" && meta.name.trim() ? meta.name : fallback;
  return (
    raw
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 64) || "skill"
  );
}

export const DEFAULT_SKILL_TOOLS = ["Claude Code", "Claude.ai", "Cursor", "Gemini CLI", "Codex"];
