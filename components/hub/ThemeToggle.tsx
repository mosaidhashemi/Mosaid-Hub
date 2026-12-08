"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { applyTheme, readThemeChoice, THEME_STORAGE_KEY, type ThemeChoice } from "@/lib/theme";

const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const media = window.matchMedia("(prefers-color-scheme: light)");
  // Im System-Modus Änderungen des Geräts sofort übernehmen
  const onSystemChange = () => {
    if (readThemeChoice() === "system") applyTheme("system");
    listener();
  };
  // Andere Tabs: Wahl übernehmen
  const onStorage = (event: StorageEvent) => {
    if (event.key === THEME_STORAGE_KEY || event.key === null) {
      applyTheme(readThemeChoice());
      listener();
    }
  };
  media.addEventListener("change", onSystemChange);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    media.removeEventListener("change", onSystemChange);
    window.removeEventListener("storage", onStorage);
  };
}

const NEXT: Record<ThemeChoice, ThemeChoice> = { system: "light", light: "dark", dark: "system" };
const LABEL: Record<ThemeChoice, string> = { system: "System", light: "Hell", dark: "Dunkel" };
const ICON: Record<ThemeChoice, React.ElementType> = { system: Monitor, light: Sun, dark: Moon };

/** Farbmodus: System → Hell → Dunkel. Die Wahl wird im Browser gespeichert. */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const choice = useSyncExternalStore(subscribe, readThemeChoice, () => "system" as ThemeChoice);
  const Icon = ICON[choice];
  const next = NEXT[choice];

  return (
    <button
      type="button"
      onClick={() => {
        applyTheme(next);
        notify();
      }}
      className={`btn btn-glass !p-2.5 ${className}`}
      title={`Farbmodus: ${LABEL[choice]} – klicken für ${LABEL[next]}`}
      aria-label={`Farbmodus: ${LABEL[choice]}. Wechseln zu ${LABEL[next]}`}
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}
