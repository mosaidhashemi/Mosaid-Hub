import { TYPE_LABELS, type ItemType } from "@/lib/types";

const ICONS: Record<ItemType, string> = {
  prompt: "✦",
  image: "◧",
  video: "▶",
  data: "≡",
};

export function TypeBadge({ type }: { type: ItemType }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-2 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide text-muted">
      <span aria-hidden>{ICONS[type]}</span>
      {TYPE_LABELS[type].singular}
    </span>
  );
}
