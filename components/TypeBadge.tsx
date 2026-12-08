import { Database, FolderGit2, Image as ImageIcon, Music, Puzzle, Sparkles, Video } from "lucide-react";
import { TYPE_LABELS, type ItemType } from "@/lib/types";

export const TYPE_ICONS: Record<ItemType, React.ElementType> = {
  prompt: Sparkles,
  image: ImageIcon,
  video: Video,
  music: Music,
  skill: Puzzle,
  repo: FolderGit2,
  data: Database,
};

export function TypeBadge({ type, overlay = false }: { type: ItemType; overlay?: boolean }) {
  const Icon = TYPE_ICONS[type];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
        overlay
          ? "border-white/25 bg-black/35 text-white backdrop-blur-md"
          : "border-line bg-hover text-muted"
      }`}
    >
      <Icon className="h-3 w-3" strokeWidth={2} />
      {TYPE_LABELS[type].singular}
    </span>
  );
}
