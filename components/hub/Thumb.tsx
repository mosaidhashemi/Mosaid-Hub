"use client";

/* eslint-disable @next/next/no-img-element */
import { useState } from "react";

/**
 * Vorschaubild mit Ersatzquelle: YouTube liefert „maxresdefault“ nicht für jedes Video
 * (dann kommt ein 120×90-Platzhalter oder ein Fehler). In dem Fall wird „hqdefault“
 * (4:3 mit Balken, daher leicht vergrößert) verwendet.
 */
export function Thumb({ src, fallback, alt, className = "" }: { src: string; fallback?: string; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  const useFallback = failed && Boolean(fallback);
  const isPlaceholder = (img: HTMLImageElement) => img.complete && img.naturalWidth <= 120;

  return (
    <img
      // Auch prüfen, wenn das Bild schon vor dem Laden von React fertig war
      ref={(img) => {
        if (img && !useFallback && fallback && isPlaceholder(img)) setFailed(true);
      }}
      src={useFallback ? fallback : src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      onLoad={(e) => {
        if (!useFallback && fallback && isPlaceholder(e.currentTarget)) setFailed(true);
      }}
      className={`${className} ${useFallback ? "scale-[1.34]" : ""}`}
    />
  );
}
