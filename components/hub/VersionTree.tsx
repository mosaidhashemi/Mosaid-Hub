import { Eye, GitBranch, WandSparkles } from "lucide-react";
import Link from "next/link";
import { CopyButton } from "@/components/CopyButton";
import { ItemPreview } from "@/components/ItemPreview";
import { wordDiff } from "@/lib/diff";
import type { Item } from "@/lib/types";

type Node = { item: Item; version: string; children: Node[]; parent?: Item };

function buildTree(family: Item[]): Node | null {
  if (family.length === 0) return null;
  const sorted = [...family].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const ids = new Set(sorted.map((i) => i.id));
  const root = sorted.find((i) => !i.parent_id || !ids.has(i.parent_id)) ?? sorted[0];
  const versions = new Map<string, string>();
  let counter = 0;
  for (const item of sorted) versions.set(item.id, item.id === root.id ? "1.0" : `1.${++counter}`);
  const byId = new Map(sorted.map((i) => [i.id, i]));

  const make = (item: Item): Node => ({
    item,
    version: versions.get(item.id) ?? "",
    parent: item.parent_id ? byId.get(item.parent_id) : undefined,
    children: sorted.filter((c) => c.parent_id === item.id && c.id !== item.id).map(make),
  });
  return make(root);
}

function TreeNode({ node, currentId, isAdmin }: { node: Node; currentId: string; isAdmin: boolean }) {
  const { item, parent } = node;
  const isCurrent = item.id === currentId;
  const rawDiff = parent ? wordDiff(parent.prompt, item.prompt) : null;
  const diff = rawDiff
    ? { added: Array.from(new Set(rawDiff.added)), removed: Array.from(new Set(rawDiff.removed)) }
    : null;
  return (
    <li>
      <div className={`glass w-64 rounded-[20px] p-3 text-left ${isCurrent ? "glow-cyan" : ""}`}>
        <div className="mb-2 flex items-start gap-2.5">
          <div className="h-11 w-14 shrink-0 overflow-hidden rounded-xl bg-black/30">
            <ItemPreview item={item} />
          </div>
          <div className="min-w-0 flex-1">
            <span className="inline-block rounded-full border border-line bg-white/5 px-2 py-0.5 text-[10px] text-muted">
              Version {node.version}
            </span>
            <p className="mt-0.5 truncate text-sm font-semibold">{node.version === "1.0" ? "Basis-Prompt" : item.title}</p>
          </div>
        </div>
        {item.prompt && <p className="line-clamp-2 font-mono text-[11px] leading-snug text-muted">{item.prompt}</p>}
        {diff && (diff.added.length > 0 || diff.removed.length > 0) && (
          <div className="mt-2 flex flex-wrap items-center gap-1 text-[11px]">
            <span className="text-muted">Änderungen</span>
            {diff.added.slice(0, 3).map((w, i) => (
              <span key={`a${i}`} className="rounded-md bg-emerald-400/15 px-1.5 text-emerald-300">
                +{w}
              </span>
            ))}
            {diff.removed.slice(0, 3).map((w, i) => (
              <span key={`r${i}`} className="rounded-md bg-rose-400/15 px-1.5 text-rose-300 line-through">
                −{w}
              </span>
            ))}
          </div>
        )}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {item.prompt && <CopyButton text={item.prompt} label="Kopieren" className="!px-2.5" />}
          {!isCurrent && (
            <Link href={`/eintrag/${item.slug}`} className="btn btn-glass btn-sm !px-2.5" title="Ansehen">
              <Eye className="h-3.5 w-3.5" />
            </Link>
          )}
          {isAdmin && (
            <Link href={`/studio?remix=${item.id}`} className="btn btn-glass btn-sm !px-2.5" title="Variation hinzufügen">
              <WandSparkles className="h-3.5 w-3.5" /> Variation
            </Link>
          )}
        </div>
      </div>
      {node.children.length > 0 && (
        <ul>
          {node.children.map((child) => (
            <TreeNode key={child.item.id} node={child} currentId={currentId} isAdmin={isAdmin} />
          ))}
        </ul>
      )}
    </li>
  );
}

export function VersionTree({ family, currentId, isAdmin }: { family: Item[]; currentId: string; isAdmin: boolean }) {
  const tree = buildTree(family);
  if (!tree || family.length < 2) return null;
  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <GitBranch className="h-5 w-5 text-cyan-300" />
        <h2 className="text-xl font-bold">Remix-Baum & Versionsverlauf</h2>
        <span className="text-sm text-muted">· {family.length} Versionen</span>
      </div>
      <div className="scroll-thin overflow-x-auto pb-4">
        <div className="tree mx-auto w-max min-w-full">
          <ul>
            <TreeNode node={tree} currentId={currentId} isAdmin={isAdmin} />
          </ul>
        </div>
      </div>
    </section>
  );
}


