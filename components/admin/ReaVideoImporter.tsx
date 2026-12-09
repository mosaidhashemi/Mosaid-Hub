"use client";

/* eslint-disable @next/next/no-img-element */
import { Clapperboard, Film, Upload } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { createItem, MAX_UPLOAD_BYTES, MODEL_SUGGESTIONS } from "@/lib/client-items";
import { videoEmbedUrl } from "@/lib/media";
import { useObjectUrl } from "@/lib/use-object-url";
import { formatTimecode, packFile, parseReaPack, type ReaPack, type ReaShot } from "@/lib/reavideo";
import { createClient } from "@/lib/supabase/client";
import { randomSuffix, slugify } from "@/lib/utils";

type Variant = "literal" | "swap" | "stylized";

const VARIANTS: { key: Variant; label: string }[] = [
  { key: "literal", label: "Literal (Nachbau)" },
  { key: "swap", label: "Gleiche Kamera, neues Motiv" },
  { key: "stylized", label: "Stilisiert" },
];

const MOTION_DE: Record<string, string> = {
  "push-in": "Push-in (ranfahren)",
  "pull-out": "Pull-out (rausfahren)",
  static: "Statisch",
  "pan-right": "Schwenk nach rechts",
  "pan-left": "Schwenk nach links",
  "tilt-up": "Neigung nach oben",
  "tilt-down": "Neigung nach unten",
  handheld: "Handkamera",
  orbit: "Kreisfahrt",
};

function baseName(name: string) {
  return name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim() || "Video";
}

/** Vorschaubild eines Shots aus dem ZIP (Object-URL wird beim Entfernen freigegeben). */
function useFrameUrls(pack: ReaPack | null) {
  const urls = useMemo(() => {
    const map = new Map<string, string>();
    if (!pack) return map;
    for (const path of [pack.storyboard, ...pack.shots.map((s) => s.firstFrame)]) {
      const file = packFile(pack, path);
      if (path && file) map.set(path, URL.createObjectURL(file));
    }
    return map;
  }, [pack]);
  useEffect(() => () => urls.forEach((url) => URL.revokeObjectURL(url)), [urls]);
  return urls;
}

function shotParams(shot: ReaShot, variant: Variant) {
  const params: Record<string, unknown> = {
    Shot: shot.index,
    Zeit: `${formatTimecode(shot.start)}–${formatTimecode(shot.end)}`,
    Dauer: `${shot.duration.toFixed(1)} s`,
  };
  if (shot.motion) params.Kamera = MOTION_DE[shot.motion] ?? shot.motion;
  if (shot.lumaKey) params.Licht = shot.lumaKey;
  if (shot.colorTemp) params.Farbtemperatur = shot.colorTemp;
  if (shot.contrast !== null) params.Kontrast = shot.contrast;
  if (shot.aspect) params.Seitenverhältnis = shot.aspect;
  if (shot.palette.length) params.Farbpalette = shot.palette;
  for (const v of VARIANTS) {
    if (v.key !== variant && shot.prompts[v.key]) params[`Variante: ${v.label}`] = shot.prompts[v.key];
  }
  params.Quelle = "Rea Video";
  return params;
}

export function ReaVideoImporter() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [pack, setPack] = useState<ReaPack | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [title, setTitle] = useState("");
  const [variant, setVariant] = useState<Variant>("literal");
  const [withCollection, setWithCollection] = useState(true);
  const [withOverview, setWithOverview] = useState(true);
  const [isPublic, setIsPublic] = useState(false);
  const [aiGenerated, setAiGenerated] = useState(false);
  const [model, setModel] = useState("");
  const [dragging, setDragging] = useState(false);
  // Originalvideo (mit Ton) – als Datei bis 50 MB oder als YouTube-/Vimeo-Link
  const [video, setVideo] = useState<File | null>(null);
  const [videoLink, setVideoLink] = useState("");
  const videoUrl = useObjectUrl(video);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ count: number; collectionSlug: string | null; overviewSlug: string | null } | null>(null);
  const frameUrls = useFrameUrls(pack);
  const busy = status !== null;

  function pickVideo(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_UPLOAD_BYTES) {
      setError(`„${file.name}“ ist größer als 50 MB. Lade das Video bei YouTube hoch (auch „nicht gelistet“ geht) und füge unten den Link ein.`);
      return;
    }
    setError(null);
    setVideo(file);
  }

  /** ZIP-Paket und optional das Originalvideo (auch zusammen abgelegt). */
  async function loadFiles(list: FileList | File[] | null) {
    const files = Array.from(list ?? []);
    const videoFile = files.find((f) => f.type.startsWith("video/") || /\.(mp4|webm|mov|m4v)$/i.test(f.name));
    if (videoFile) pickVideo(videoFile);
    const zip = files.find((f) => /\.zip$/i.test(f.name) || f.type.includes("zip"));
    if (zip) await load(zip);
  }

  async function load(file: File | undefined) {
    if (!file) return;
    setError(null);
    setDone(null);
    try {
      const parsed = parseReaPack(new Uint8Array(await file.arrayBuffer()));
      setPack(parsed);
      setSelected(parsed.shots.map((s) => s.index));
      setTitle(baseName(parsed.sourceName));
    } catch (err) {
      setPack(null);
      setError((err as Error).message);
    }
  }

  async function runImport() {
    if (!pack) return;
    setError(null);
    const supabase = createClient();
    const name = title.trim() || baseName(pack.sourceName);
    const shots = pack.shots.filter((s) => selected.includes(s.index));
    const tags = ["rea-video", slugify(name)];
    try {
      let collectionId: string | null = null;
      let collectionSlug: string | null = null;
      if (withCollection) {
        setStatus("Lege Sammlung an …");
        const row = {
          name: `Rea Video: ${name}`.slice(0, 120),
          description: `${pack.shots.length} Shots aus „${pack.sourceName}“ (${pack.duration.toFixed(1)} s, ${pack.width}×${pack.height}), analysiert mit reavideo.video.`,
          is_public: isPublic,
        };
        const base = slugify(`rea-video-${name}`);
        let result = await supabase.from("collections").insert({ ...row, slug: base }).select("id,slug").single();
        if (result.error?.code === "23505") {
          result = await supabase.from("collections").insert({ ...row, slug: `${base}-${randomSuffix()}` }).select("id,slug").single();
        }
        if (result.error) throw new Error(result.error.message);
        collectionId = result.data.id as string;
        collectionSlug = result.data.slug as string;
      }
      const collectionIds = collectionId ? [collectionId] : [];

      let overview: { id: string; slug: string } | null = null;
      const link = videoEmbedUrl(videoLink.trim()) ? videoLink.trim() : "";
      const hasVideo = Boolean(video || link);
      if (withOverview && (pack.storyboard || hasVideo)) {
        setStatus(video ? "Lade Originalvideo hoch …" : "Lade Storyboard hoch …");
        const briefText = Object.entries(pack.brief)
          .map(([key, value]) => `${key}: ${value}`)
          .join(" · ");
        const storyboard = packFile(pack, pack.storyboard, `${slugify(name)}-storyboard.jpg`);
        overview = await createItem(supabase, {
          type: hasVideo ? "video" : "image",
          title: hasVideo ? `${name} – Originalvideo` : `${name} – Storyboard`,
          description: `Shot-für-Shot-Analyse von „${pack.sourceName}“: ${pack.shots.length} Shots, ${pack.duration.toFixed(1)} s, ${pack.width}×${pack.height}. Die einzelnen Shots findest du unten bei den Versionen.`,
          prompt: briefText || null,
          model: model || null,
          params: {
            Quelle: "Rea Video",
            Shots: pack.shots.length,
            Dauer: `${pack.duration.toFixed(1)} s`,
            Auflösung: `${pack.width}×${pack.height}`,
            ...(pack.bpm ? { Tempo: `${pack.bpm} BPM` } : {}),
          },
          tags: [...tags, "storyboard"],
          is_public: isPublic,
          ai_generated: aiGenerated,
          // Mit Video: Video als Datei (oder Link), Storyboard als Vorschaubild
          file: video ?? (hasVideo ? null : storyboard),
          thumb: hasVideo ? storyboard : null,
          external_url: link || null,
          collectionIds,
        });
      }
      const videoTarget = overview && hasVideo ? `/eintrag/${overview.slug}` : null;

      for (const [position, shot] of shots.entries()) {
        setStatus(`Importiere Shot ${position + 1}/${shots.length} …`);
        const number = String(shot.index).padStart(2, "0");
        await createItem(supabase, {
          type: "image",
          title: `${name} – Shot ${number}`,
          description: [
            `Shot ${number} · ${formatTimecode(shot.start)}–${formatTimecode(shot.end)} (${shot.duration.toFixed(1)} s)`,
            shot.motion ? `Kamera: ${MOTION_DE[shot.motion] ?? shot.motion}` : null,
            shot.lumaKey ? `Licht: ${shot.lumaKey}` : null,
          ]
            .filter(Boolean)
            .join(" · "),
          prompt: shot.prompts[variant] || shot.prompts.literal || null,
          model: model || null,
          params: shotParams(shot, variant),
          tags: [...tags, ...(shot.motion ? [shot.motion] : []), ...(shot.lumaKey ? [shot.lumaKey] : [])],
          is_public: isPublic,
          ai_generated: aiGenerated,
          parent_id: overview?.id ?? null,
          // „Im Originalvideo ansehen“ springt genau an den Anfang dieses Shots
          external_url: videoTarget ? `${videoTarget}?t=${shot.start.toFixed(2)}` : null,
          file: packFile(pack, shot.firstFrame, `${slugify(name)}-shot-${number}.jpg`),
          collectionIds,
        });
      }

      setDone({ count: shots.length + (overview ? 1 : 0), collectionSlug, overviewSlug: overview?.slug ?? null });
      setPack(null);
      setVideo(null);
      setVideoLink("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setStatus(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {!pack && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            loadFiles(e.dataTransfer.files);
          }}
          onClick={() => inputRef.current?.click()}
          className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-6 py-12 text-center transition ${
            dragging ? "border-cyan-300 bg-cyan-400/10" : "border-cyan-300/40 hover:border-violet-300/60"
          }`}
        >
          <Upload className="h-8 w-8 text-accent" />
          <p className="text-lg font-medium">Rea-Video-Paket hierher ziehen</p>
          <p className="text-sm text-muted">
            die Datei <code className="font-mono">rea-video-pack-….zip</code> – gern zusammen mit dem Originalvideo · oder{" "}
            <span className="text-accent">auswählen</span>
          </p>
          <input
            ref={inputRef}
            type="file"
            accept=".zip,application/zip,video/*"
            multiple
            className="hidden"
            onChange={(e) => {
              loadFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </div>
      )}

      {error && <p className="rounded-xl border border-danger/40 p-3 text-sm text-danger">{error}</p>}

      {done && (
        <div className="glass flex flex-col gap-3 rounded-[24px] p-5">
          <p className="text-lg font-semibold text-success">✓ {done.count} Einträge importiert</p>
          <div className="flex flex-wrap gap-2">
            {done.overviewSlug && (
              <Link href={`/eintrag/${done.overviewSlug}`} className="btn btn-gradient">
                Übersicht mit allen Shots ansehen
              </Link>
            )}
            {done.collectionSlug && (
              <Link href={`/sammlungen/${done.collectionSlug}`} className="btn btn-glass">
                Zur Sammlung
              </Link>
            )}
            <button type="button" onClick={() => setDone(null)} className="btn btn-glass">
              Weiteres Paket importieren
            </button>
          </div>
        </div>
      )}

      {pack && (
        <>
          <section className="glass grid gap-4 rounded-[24px] p-5 md:grid-cols-[260px_minmax(0,1fr)]">
            {pack.storyboard && frameUrls.get(pack.storyboard) ? (
              <img src={frameUrls.get(pack.storyboard)} alt="Storyboard" className="w-full rounded-xl object-cover" />
            ) : (
              <div className="grid aspect-video place-items-center rounded-xl bg-sunken">
                <Clapperboard className="h-8 w-8 text-muted" />
              </div>
            )}
            <div className="flex flex-col gap-1 text-sm">
              <p className="text-lg font-semibold">{pack.sourceName}</p>
              <p className="text-muted">
                {pack.shots.length} Shots · {pack.duration.toFixed(1)} s · {pack.width}×{pack.height}
                {pack.generatedAt ? ` · analysiert am ${new Date(pack.generatedAt).toLocaleDateString("de-DE")}` : ""}
              </p>
              {Object.keys(pack.brief).length > 0 && (
                <p className="text-muted">
                  Brief:{" "}
                  {Object.entries(pack.brief)
                    .map(([k, v]) => `${k}: ${v}`)
                    .join(" · ")}
                </p>
              )}
            </div>
          </section>

          <section className="glass grid gap-4 rounded-[24px] p-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div className="flex flex-col gap-2 text-sm md:col-span-2">
              <span className="flex items-center gap-2 font-semibold">
                <Film className="h-4 w-4 text-accent" /> Originalvideo mit Ton (optional, empfohlen)
              </span>
              <span className="text-muted">
                Dann bekommst du eine Übersicht mit abspielbarem Video, und jeder Shot springt mit „Im Originalvideo ansehen“
                genau an seine Stelle.
              </span>
            </div>
            {videoUrl ? (
              <div className="flex flex-col gap-2 md:col-span-2">
                <video src={videoUrl} controls playsInline className="max-h-72 w-full rounded-xl bg-black" />
                <div className="flex items-center gap-2 text-xs text-muted">
                  {video?.name} · {(video?.size ?? 0) < 1024 * 1024 ? `${Math.ceil((video?.size ?? 0) / 1024)} KB` : `${((video?.size ?? 0) / 1024 / 1024).toFixed(1)} MB`}
                  <button type="button" onClick={() => setVideo(null)} className="btn btn-glass btn-sm">
                    entfernen
                  </button>
                </div>
              </div>
            ) : (
              <>
                <label className="flex flex-col gap-1 text-sm">
                  Videodatei (MP4/WebM, bis 50 MB)
                  <input
                    type="file"
                    accept="video/*"
                    onChange={(e) => pickVideo(e.target.files?.[0])}
                    className="text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-surface-2 file:px-3 file:py-1.5 file:text-text"
                  />
                </label>
                <label className="flex flex-col gap-1 text-sm">
                  …oder Link (YouTube/Vimeo)
                  <input
                    type="url"
                    value={videoLink}
                    onChange={(e) => setVideoLink(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=…"
                    className="input"
                  />
                </label>
              </>
            )}
          </section>

          <section className="grid gap-4 md:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm">
              Titel (wird vor jeden Shot gesetzt)
              <input value={title} onChange={(e) => setTitle(e.target.value)} className="input" />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              Haupt-Prompt je Shot
              <select value={variant} onChange={(e) => setVariant(e.target.value as Variant)} className="input">
                {VARIANTS.map((v) => (
                  <option key={v.key} value={v.key}>
                    {v.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              Für welches Modell? (optional)
              <input
                value={model}
                onChange={(e) => setModel(e.target.value)}
                list="rea-models"
                placeholder="z. B. Kling, Runway, Veo"
                className="input"
              />
              <datalist id="rea-models">
                {MODEL_SUGGESTIONS.map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
            </label>
            <div className="flex flex-col justify-end gap-2 text-sm">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={withCollection} onChange={(e) => setWithCollection(e.target.checked)} />
                Eigene Sammlung anlegen
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={withOverview}
                  disabled={!pack.storyboard && !video && !videoLink}
                  onChange={(e) => setWithOverview(e.target.checked)}
                />
                Übersicht mit Video/Storyboard (Shots erscheinen als Versionen)
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />
                Öffentlich sichtbar
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={aiGenerated} onChange={(e) => setAiGenerated(e.target.checked)} />
                Das Video ist KI-generiert (Kennzeichnung)
              </label>
            </div>
          </section>

          <section className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span className="text-muted">
                {selected.length} von {pack.shots.length} Shots ausgewählt
              </span>
              <button
                type="button"
                className="btn btn-glass btn-sm"
                onClick={() => setSelected(selected.length ? [] : pack.shots.map((s) => s.index))}
              >
                {selected.length ? "Keine" : "Alle"} auswählen
              </button>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {pack.shots.map((shot) => {
                const checked = selected.includes(shot.index);
                const url = shot.firstFrame ? frameUrls.get(shot.firstFrame) : undefined;
                return (
                  <li key={shot.index}>
                    <label className={`glass flex h-full cursor-pointer flex-col gap-2 rounded-2xl p-3 ${checked ? "glow-cyan" : "opacity-60"}`}>
                      <span className="relative block aspect-video overflow-hidden rounded-xl bg-sunken">
                        {url && <img src={url} alt={`Shot ${shot.index}`} className="h-full w-full object-cover" />}
                        <span className="absolute left-2 top-2 rounded-full bg-black/55 px-2 py-0.5 font-mono text-[11px] text-white">
                          SHOT {String(shot.index).padStart(2, "0")} · {formatTimecode(shot.start)}
                        </span>
                      </span>
                      <span className="flex items-start gap-2">
                        <input
                          type="checkbox"
                          className="mt-1"
                          checked={checked}
                          onChange={() =>
                            setSelected(checked ? selected.filter((i) => i !== shot.index) : [...selected, shot.index])
                          }
                        />
                        <span className="flex min-w-0 flex-col gap-1">
                          <span className="text-xs text-muted">
                            {[shot.motion && (MOTION_DE[shot.motion] ?? shot.motion), shot.lumaKey, `${shot.duration.toFixed(1)} s`]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                          <span className="line-clamp-3 text-[13px] leading-snug">{shot.prompts[variant] || shot.prompts.literal}</span>
                          {shot.palette.length > 0 && (
                            <span className="flex gap-1">
                              {shot.palette.map((color) => (
                                <span key={color} className="h-3 w-5 rounded-sm border border-line" style={{ background: color }} title={color} />
                              ))}
                            </span>
                          )}
                        </span>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </section>

          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={runImport} disabled={busy || selected.length === 0} className="btn btn-gradient">
              {status ?? `${selected.length} Shots importieren`}
            </button>
            <button
              type="button"
              onClick={() => {
                setPack(null);
                setVideo(null);
                setVideoLink("");
              }}
              disabled={busy}
              className="btn btn-glass"
            >
              Abbrechen
            </button>
          </div>
        </>
      )}
    </div>
  );
}
