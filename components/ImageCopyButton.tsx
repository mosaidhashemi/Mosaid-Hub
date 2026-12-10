"use client";

import { Check, ImageDown } from "lucide-react";
import { useState } from "react";
import { copyImageToClipboard } from "@/lib/transfer";

/** Kopiert ein Bild in die Zwischenablage – danach mit Strg/⌘+V in ChatGPT, Midjourney, Canva & Co. einfügen. */
export function ImageCopyButton({ url, className = "" }: { url: string; className?: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");

  async function copy(event: React.MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    setState("busy");
    try {
      await copyImageToClipboard(url);
      setState("done");
      setTimeout(() => setState("idle"), 1600);
    } catch (error) {
      setState("idle");
      alert(error instanceof Error ? error.message : "Bild konnte nicht kopiert werden.");
    }
  }

  return (
    <button type="button" onClick={copy} disabled={state === "busy"} className={className} aria-live="polite">
      {state === "done" ? "Bild kopiert" : state === "busy" ? "Kopiere …" : "Bild kopieren"}
      {state === "done" ? <Check className="h-5 w-5" /> : <ImageDown className="h-5 w-5" />}
    </button>
  );
}
