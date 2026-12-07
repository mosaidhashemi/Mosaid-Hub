"use client";

import { useEffect } from "react";

/** Meldet der einbettenden Seite die Höhe, damit das iframe mitwächst. */
export function EmbedResizer({ frameId }: { frameId: string }) {
  useEffect(() => {
    if (window.parent === window) return;
    const send = () =>
      window.parent.postMessage(
        { type: "mosaid-hub:height", id: frameId, height: document.documentElement.scrollHeight },
        "*",
      );
    send();
    const observer = new ResizeObserver(send);
    observer.observe(document.body);
    window.addEventListener("load", send);
    return () => {
      observer.disconnect();
      window.removeEventListener("load", send);
    };
  }, [frameId]);
  return null;
}
