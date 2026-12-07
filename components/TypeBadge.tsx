import { Database, Image as ImageIcon, Sparkles, Video } from "lucide-react";
import { TYPE_LABELS, type ItemType } from "@/lib/types";

const ICONS: Record<ItemType, React.ElementType> = {
  prompt: Sparkles,
  image: ImageIcon,
  video: Video,
  data: Database,
};

export function TypeBadge({ type, overlay = false }: { type: ItemType; overlay?: boolean }) {
  const Icon = ICONS[type];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
        overlay
          ? "border-white/25 bg-black/35 text-white backdrop-blur-md"
          : "border-line bg-white/[0.05] text-muted"
      }`}
    >
      <Icon className="h-3 w-3" strokeWidth={2} />
      {TYPE_LABELS[type].singular}
    </span>
  );
}
