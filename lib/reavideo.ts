import { strFromU8, unzipSync } from "fflate";

/** Ein Shot aus einem Rea-Video-Paket (prompts.json bzw. breakdown.json). */
export type ReaShot = {
  index: number;
  start: number;
  end: number;
  duration: number;
  firstFrame: string | null;
  midFrame: string | null;
  lumaKey: string | null;
  contrast: number | null;
  colorTemp: string | null;
  motion: string | null;
  palette: string[];
  aspect: string | null;
  prompts: { literal: string; swap: string; stylized: string };
};

export type ReaPack = {
  version: string;
  sourceName: string;
  duration: number;
  width: number;
  height: number;
  generatedAt: string | null;
  brief: Record<string, string>;
  shots: ReaShot[];
  /** Dateien des ZIP-Archivs (Pfad → Inhalt) */
  files: Record<string, Uint8Array>;
  storyboard: string | null;
  /** Tempo der Tonspur (aus breakdown.json), falls gemessen */
  bpm: number | null;
};

export const MAX_PACK_BYTES = 200 * 1024 * 1024;

type RawShot = {
  index?: unknown;
  start?: unknown;
  end?: unknown;
  duration?: unknown;
  frames?: { first?: unknown; mid?: unknown };
  measured?: Record<string, unknown>;
  metrics?: Record<string, unknown>;
  prompts?: { literal?: unknown; swap?: unknown; stylized?: unknown };
};

const num = (value: unknown, fallback = 0) => (typeof value === "number" && Number.isFinite(value) ? value : fallback);
const str = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);

/** Datei im Archiv finden – auch wenn das Paket in einem Unterordner neu gezippt wurde. */
function findFile(files: Record<string, Uint8Array>, path: string | null) {
  if (!path) return null;
  if (files[path]) return path;
  const match = Object.keys(files).find((name) => name.endsWith(`/${path}`));
  return match ?? null;
}

/** Zeitangabe wie in Rea Video, z. B. 00:04.06 */
export function formatTimecode(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  return `${String(minutes).padStart(2, "0")}:${rest.toFixed(2).padStart(5, "0")}`;
}

/** Liest ein „Rea Video“-Paket (rea-video-pack-*.zip) komplett im Browser. */
export function parseReaPack(zip: Uint8Array): ReaPack {
  if (zip.byteLength > MAX_PACK_BYTES) throw new Error("Das Paket ist größer als 200 MB.");
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(zip, { filter: (file) => !file.name.startsWith("__MACOSX/") });
  } catch {
    throw new Error("Die Datei ist kein gültiges ZIP-Archiv.");
  }

  const jsonPath = findFile(files, "prompts.json") ?? findFile(files, "breakdown.json");
  if (!jsonPath) throw new Error("Kein Rea-Video-Paket: prompts.json fehlt im ZIP.");
  let data: { version?: unknown; generatedAt?: unknown; source?: Record<string, unknown>; brief?: unknown; shots?: unknown };
  try {
    data = JSON.parse(strFromU8(files[jsonPath]));
  } catch {
    throw new Error("prompts.json ist beschädigt.");
  }
  const version = str(data.version) ?? "";
  if (!version.startsWith("reavideo.")) throw new Error("Unbekanntes Format – erwartet wird ein Paket von reavideo.video.");
  if (!Array.isArray(data.shots) || data.shots.length === 0) throw new Error("Das Paket enthält keine Shots.");

  const shots: ReaShot[] = (data.shots as RawShot[]).slice(0, 200).map((raw, position) => {
    const m = (raw.measured ?? raw.metrics ?? {}) as Record<string, unknown>;
    const motion = m.motion as { kind?: unknown } | string | undefined;
    return {
      index: num(raw.index, position + 1),
      start: num(raw.start),
      end: num(raw.end),
      duration: num(raw.duration, num(raw.end) - num(raw.start)),
      firstFrame: findFile(files, str(raw.frames?.first)),
      midFrame: findFile(files, str(raw.frames?.mid)),
      lumaKey: str(m.lumaKey),
      contrast: typeof m.contrast === "number" ? m.contrast : null,
      colorTemp: str(m.colorTemp),
      motion: typeof motion === "string" ? str(motion) : str(motion?.kind),
      palette: Array.isArray(m.palette) ? m.palette.filter((c): c is string => typeof c === "string").slice(0, 8) : [],
      aspect: str(m.aspect),
      prompts: {
        literal: str(raw.prompts?.literal) ?? "",
        swap: str(raw.prompts?.swap) ?? "",
        stylized: str(raw.prompts?.stylized) ?? "",
      },
    };
  });

  const source = data.source ?? {};
  const brief: Record<string, string> = {};
  if (data.brief && typeof data.brief === "object") {
    for (const [key, value] of Object.entries(data.brief as Record<string, unknown>)) {
      if (typeof value === "string" && value.trim()) brief[key] = value.trim();
    }
  }

  // Tonspur-Infos stehen nur in breakdown.json
  let bpm: number | null = null;
  const breakdownPath = findFile(files, "breakdown.json");
  if (breakdownPath) {
    try {
      const breakdown = JSON.parse(strFromU8(files[breakdownPath])) as { audio?: { bpm?: unknown } | null };
      if (typeof breakdown.audio?.bpm === "number" && breakdown.audio.bpm > 0) bpm = Math.round(breakdown.audio.bpm);
    } catch {
      // ohne Tonspur-Infos weiter
    }
  }

  return {
    bpm,
    version,
    sourceName: str(source.name) ?? "Video",
    duration: num(source.duration),
    width: num(source.width),
    height: num(source.height),
    generatedAt: str(data.generatedAt),
    brief,
    shots,
    files,
    storyboard: findFile(files, "storyboard.jpg"),
  };
}

/** JPG/PNG aus dem Archiv als Datei (für den Upload). */
export function packFile(pack: ReaPack, path: string | null, name?: string): File | null {
  if (!path || !pack.files[path]) return null;
  const type = path.endsWith(".png") ? "image/png" : "image/jpeg";
  return new File([pack.files[path] as BlobPart], name ?? path.split("/").pop() ?? "bild.jpg", { type });
}
