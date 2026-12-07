"use client";

import { Star } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export function FavoriteButton({
  itemId,
  initial,
  className = "",
  withLabel = false,
}: {
  itemId: string;
  initial: boolean;
  className?: string;
  withLabel?: boolean;
}) {
  const router = useRouter();
  const [value, setValue] = useState(initial);
  const [busy, setBusy] = useState(false);

  async function toggle(event: React.MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    setBusy(true);
    const next = !value;
    setValue(next);
    const { error } = await createClient().from("items").update({ is_featured: next }).eq("id", itemId);
    setBusy(false);
    if (error) {
      setValue(!next);
      alert(`Fehler: ${error.message}`);
      return;
    }
    router.refresh();
  }

  return (
    <button
      type="button"
      disabled={busy}
      onClick={toggle}
      title={value ? "Aus Favoriten entfernen" : "Zu Favoriten"}
      className={className || "btn btn-glass btn-sm !px-2.5"}
    >
      <Star className={`h-4 w-4 ${value ? "fill-amber-300 text-amber-300" : ""}`} />
      {withLabel && (value ? "Favorit" : "Zu Favoriten")}
    </button>
  );
}
