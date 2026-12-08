"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

export function CopyButton({
  text,
  label = "Kopieren",
  className = "",
  size = "sm",
  iconRight = false,
}: {
  text: string;
  label?: string;
  className?: string;
  size?: "sm" | "md" | "lg";
  iconRight?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  async function copy(event: React.MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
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

  const Icon = copied ? Check : Copy;
  const sizeClass = size === "sm" ? "btn-sm" : size === "lg" ? "!px-5 !py-3 !text-base" : "";
  return (
    <button
      type="button"
      onClick={copy}
      className={`btn btn-glass ${sizeClass} ${iconRight ? "justify-between" : ""} ${className}`}
      aria-live="polite"
      {...(label ? {} : { "aria-label": copied ? "Kopiert" : "Kopieren", title: "Kopieren" })}
    >
      {!iconRight && <Icon className="h-3.5 w-3.5" />}
      {label ? (copied ? "Kopiert" : label) : null}
      {iconRight && <Icon className="h-4 w-4" />}
    </button>
  );
}
