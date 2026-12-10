"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { copyText } from "@/lib/transfer";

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
    await copyText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  const Icon = copied ? Check : Copy;
  const sizeClass = size === "sm" ? "btn-sm" : size === "lg" ? "!px-5 !py-3 !text-base" : "";
  return (
    <button
      type="button"
      onClick={copy}
      // Ziehen statt klicken: Text direkt in ChatGPT, Midjourney & Co. ablegen
      draggable
      onDragStart={(event) => {
        event.dataTransfer.setData("text/plain", text);
        event.dataTransfer.effectAllowed = "copy";
      }}
      title={label ? "Klicken zum Kopieren – oder in ein anderes Fenster ziehen" : "Kopieren (oder ziehen)"}
      className={`btn btn-glass ${sizeClass} ${iconRight ? "justify-between" : ""} ${className}`}
      aria-live="polite"
      {...(label ? {} : { "aria-label": copied ? "Kopiert" : "Kopieren" })}
    >
      {!iconRight && <Icon className="h-3.5 w-3.5" />}
      {label ? (copied ? "Kopiert" : label) : null}
      {iconRight && <Icon className="h-4 w-4" />}
    </button>
  );
}
