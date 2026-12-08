import { Star } from "lucide-react";

export function StarRating({ value }: { value: number | null }) {
  if (!value) return null;
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${value} von 5 Sternen`} title={`${value} von 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={`h-3.5 w-3.5 ${n <= value ? "fill-amber-300 text-amber-300" : "text-muted/40"}`} />
      ))}
    </span>
  );
}
