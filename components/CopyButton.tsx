"use client";

import { useState } from "react";

export function CopyButton({
  text,
  label = "Kopieren",
  className = "",
}: {
  text: string;
  label?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <button
      type="button"
      onClick={copy}
      className={`btn btn-ghost !px-3 !py-1.5 text-xs ${className}`}
      aria-live="polite"
    >
      {copied ? "Kopiert ✓" : label}
    </button>
  );
}
