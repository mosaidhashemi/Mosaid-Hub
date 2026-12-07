"use client";

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createItem, titleFrom } from "@/lib/client-items";
import { createClient } from "@/lib/supabase/client";

/** „[Neu] Ergänzen …“ – Prompt-Idee blitzschnell privat speichern. */
export function QuickCapture() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    try {
      await createItem(createClient(), {
        type: "prompt",
        title: titleFrom(text, "Notiz"),
        prompt: text,
        tags: ["notiz"],
        is_public: false,
      });
      setText("");
      router.refresh();
    } catch (err) {
      alert((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="relative">
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="[Neu] Ergänzen …"
        disabled={busy}
        className="input !rounded-2xl !pr-11 text-sm"
        aria-label="Schnell eine Prompt-Idee speichern"
      />
      <button
        type="submit"
        disabled={busy || !text.trim()}
        className="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-xl text-cyan-300 hover:bg-white/5 disabled:opacity-40"
        aria-label="Speichern"
      >
        <Plus className="h-4 w-4" />
      </button>
    </form>
  );
}
