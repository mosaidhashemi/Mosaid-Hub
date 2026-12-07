"use client";

import { useEffect, useMemo } from "react";

/** Temporäre Vorschau-URL für eine lokale Datei (wird automatisch freigegeben). */
export function useObjectUrl(file: File | null | undefined, enabled = true) {
  const url = useMemo(() => (file && enabled ? URL.createObjectURL(file) : null), [file, enabled]);
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  return url;
}
