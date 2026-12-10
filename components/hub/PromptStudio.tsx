"use client";

/* eslint-disable @next/next/no-img-element */
import {
  Box,
  Camera,
  Clapperboard,
  Grid3x3,
  Palette,
  Plus,
  RotateCcw,
  Sparkles,
  Upload,
  WandSparkles,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { CopyButton } from "@/components/CopyButton";
import { createItem, MODEL_SUGGESTIONS, titleFrom, typeForFile } from "@/lib/client-items";
import { createClient } from "@/lib/supabase/client";
import { useObjectUrl } from "@/lib/use-object-url";
import type { Collection } from "@/lib/types";
import { parseTags } from "@/lib/utils";

const STYLES = [
  { key: "Kino", icon: Clapperboard, phrase: "cinematic film still, anamorphic lens", bg: "from-amber-500/40 to-rose-500/30" },
  { key: "Anime", icon: Sparkles, phrase: "anime style illustration, cel shading", bg: "from-pink-500/40 to-violet-500/30" },
  { key: "3D-Render", icon: Box, phrase: "3D render, octane render, ultra detailed", bg: "from-cyan-500/40 to-blue-500/30" },
  { key: "Foto", icon: Camera, phrase: "photorealistic photograph, 8k, sharp focus", bg: "from-emerald-500/30 to-cyan-500/30" },
  { key: "Aquarell", icon: Palette, phrase: "watercolor painting, soft edges", bg: "from-sky-400/30 to-indigo-400/30" },
  { key: "Pixel-Art", icon: Grid3x3, phrase: "pixel art, 16-bit", bg: "from-lime-400/30 to-emerald-500/30" },
] as const;

const LIGHT: Record<string, string> = {
  Cyberpunk: "neon cyberpunk lighting",
  Dämmerung: "dusk lighting",
  Studio: "studio lighting",
  "Goldene Stunde": "golden hour lighting",
  Mondlicht: "moonlight",
  Neon: "neon glow",
};

const CAMERA: Record<string, string> = {
  Weitwinkel: "wide-angle shot",
  "85mm": "85mm lens",
  Makro: "macro shot",
  Nahaufnahme: "close-up",
  Kranfahrt: "crane shot",
  Drohne: "aerial drone shot",
  "Tracking-Shot": "tracking shot",
};

const DETAILS: Record<string, string> = {
  Nebel: "fog",
  Regen: "rain",
  Reflexionen: "reflections",
  Partikel: "floating particles",
  Bokeh: "bokeh",
  Filmkorn: "film grain",
};

const RATIOS = ["16:9", "9:16", "1:1", "4:5", "21:9"];

export type StudioParent = {
  id: string;
  title: string;
  prompt: string | null;
  model: string | null;
  params: Record<string, unknown>;
  previewUrl: string | null;
  previewIsVideo: boolean;
};

function intensityWord(value: number, low: string, high: string) {
  if (value < 34) return low;
  if (value > 66) return high;
  return "";
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="glass flex flex-col gap-4 rounded-[22px] p-5">
      <h3 className="text-lg font-semibold">{title}</h3>
      {children}
    </section>
  );
}

function Slider({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <label className="flex items-center gap-4 text-sm text-muted">
      <span className="w-24 shrink-0">{label}</span>
      <input
        type="range"
        min={0}
        max={100}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="range"
        style={{ "--value": `${value}%` } as React.CSSProperties}
      />
      <span className="w-8 text-right font-mono text-xs tabular-nums text-text">{value}</span>
    </label>
  );
}

export function PromptStudio({ parent, collections }: { parent: StudioParent | null; collections: Collection[] }) {
  const router = useRouter();
  const saved = (parent?.params ?? {}) as Record<string, unknown>;

  const [base, setBase] = useState<string>(
    typeof saved.Grundidee === "string" ? saved.Grundidee : (parent?.prompt ?? ""),
  );
  const [style, setStyle] = useState<string>(typeof saved.Stil === "string" ? saved.Stil : "");
  const [light, setLight] = useState<string>(typeof saved.Licht === "string" ? saved.Licht.replace(/ \(\d+%\)$/, "") : "");
  const [lightIntensity, setLightIntensity] = useState(60);
  const [camera, setCamera] = useState<string[]>(Array.isArray(saved.Kamera) ? (saved.Kamera as string[]) : []);
  const [details, setDetails] = useState<string[]>(Array.isArray(saved.Details) ? (saved.Details as string[]) : []);
  const [detailIntensity, setDetailIntensity] = useState(50);
  const [ratio, setRatio] = useState<string>(typeof saved.Seitenverhältnis === "string" ? saved.Seitenverhältnis : "");
  const [model, setModel] = useState(parent?.model ?? "");
  const [title, setTitle] = useState("");
  const [tags, setTags] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  // Studio-Ergebnisse stammen aus KI-Modellen → standardmäßig gekennzeichnet
  const [aiGenerated, setAiGenerated] = useState(true);
  const [collectionId, setCollectionId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fileUrl = useObjectUrl(file);

  const finalPrompt = useMemo(() => {
    const parts: string[] = [];
    if (base.trim()) parts.push(base.trim().replace(/[,\s]+$/, ""));
    const s = STYLES.find((x) => x.key === style);
    if (s) parts.push(s.phrase);
    if (light) parts.push([intensityWord(lightIntensity, "soft", "dramatic"), LIGHT[light]].filter(Boolean).join(" "));
    for (const c of camera) parts.push(CAMERA[c]);
    const adj = intensityWord(detailIntensity, "subtle", "heavy");
    for (const d of details) parts.push([adj, DETAILS[d]].filter(Boolean).join(" "));
    if (ratio) parts.push(`aspect ratio ${ratio}`);
    return parts.join(", ");
  }, [base, style, light, lightIntensity, camera, details, detailIntensity, ratio]);

  const toggle = (list: string[], value: string, set: (v: string[]) => void) =>
    set(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

  function reset() {
    setBase("");
    setStyle("");
    setLight("");
    setCamera([]);
    setDetails([]);
    setRatio("");
    setFile(null);
    setTitle("");
  }

  async function save() {
    setError(null);
    if (!finalPrompt.trim()) return setError("Bitte zuerst eine Grundidee eingeben oder Bausteine wählen.");
    setStatus(file ? "Lädt hoch …" : "Wird gespeichert …");
    const params: Record<string, unknown> = { Grundidee: base.trim() };
    if (style) params.Stil = style;
    if (light) params.Licht = `${light} (${lightIntensity}%)`;
    if (camera.length) params.Kamera = camera;
    if (details.length) params.Details = details;
    if (ratio) params.Seitenverhältnis = ratio;
    try {
      const { slug } = await createItem(createClient(), {
        type: typeForFile(file),
        title: title || (parent ? parent.title : titleFrom(base, "Neuer Prompt")),
        prompt: finalPrompt,
        model,
        params,
        tags: parseTags(tags),
        is_public: isPublic,
        ai_generated: aiGenerated,
        parent_id: parent?.id ?? null,
        file,
        collectionIds: collectionId ? [collectionId] : [],
      });
      router.push(`/eintrag/${slug}`);
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setStatus(null);
    }
  }

  const preview = fileUrl ?? parent?.previewUrl ?? null;
  const previewIsVideo = file ? file.type.startsWith("video/") : Boolean(parent?.previewIsVideo);

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <div className="flex flex-col gap-5">
        <section className="glass flex flex-col gap-4 rounded-[24px] p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">Vorschau</h2>
            {parent && <span className="truncate text-xs text-muted">Variation von „{parent.title}“</span>}
          </div>
          <div className="relative aspect-video overflow-hidden rounded-[18px] border border-line bg-sunken">
            {preview ? (
              previewIsVideo ? (
                <video src={preview} controls playsInline className="h-full w-full object-cover" />
              ) : (
                <img src={preview} alt="" className="h-full w-full object-cover" />
              )
            ) : (
              <div className="grid h-full place-items-end bg-[radial-gradient(90%_90%_at_20%_10%,rgb(56_189_248/0.22),transparent_60%),radial-gradient(90%_90%_at_90%_90%,rgb(167_139_250/0.3),transparent_60%)] p-4 text-center text-xs text-muted sm:place-items-center sm:p-8 sm:text-sm">
                Erzeuge das Bild/Video mit deinem Generator und lade das Ergebnis hier hoch – oder speichere nur den Prompt.
              </div>
            )}
            <div className="absolute left-3 top-3 flex flex-col gap-2">
              <label className="btn btn-glass btn-sm cursor-pointer">
                <Upload className="h-3.5 w-3.5" /> Ergebnis hochladen
                <input
                  type="file"
                  accept="image/*,video/*"
                  className="hidden"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
              </label>
              <select value={ratio} onChange={(e) => setRatio(e.target.value)} className="btn btn-glass btn-sm !pr-3 text-left" aria-label="Seitenverhältnis">
                <option value="">Seitenverhältnis</option>
                {RATIOS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label className="flex flex-col gap-1.5 text-sm text-muted">
            Grundidee
            <textarea
              value={base}
              onChange={(e) => setBase(e.target.value)}
              rows={3}
              placeholder="z. B. Ein neondurchfluteter Straßenzug bei Nacht"
              className="input font-mono text-sm text-text"
            />
          </label>
          <div className="rounded-2xl border border-line bg-sunken p-4">
            <p className="mb-1 text-xs uppercase tracking-wide text-muted">Fertiger Prompt</p>
            <p className="whitespace-pre-wrap break-words font-mono text-sm leading-relaxed">
              {finalPrompt || <span className="text-muted">…</span>}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={reset} className="btn btn-glass">
              <RotateCcw className="h-4 w-4" /> Neues Element
            </button>
            <CopyButton text={finalPrompt} size="md" />
            <button type="button" onClick={save} disabled={Boolean(status)} className="btn btn-gradient flex-1">
              <WandSparkles className="h-4 w-4" /> {status ?? (parent ? "Variation speichern" : "Prompt speichern")}
            </button>
          </div>
          {error && <p className="rounded-xl border border-danger/40 p-3 text-sm text-danger">{error}</p>}
        </section>

        <section className="glass grid gap-3 rounded-[24px] p-5 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-sm text-muted">
            Titel
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={parent ? parent.title : titleFrom(base, "Neuer Prompt")}
              className="input text-text"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm text-muted">
            Modell
            <input value={model} onChange={(e) => setModel(e.target.value)} list="studio-models" className="input text-text" />
            <datalist id="studio-models">
              {MODEL_SUGGESTIONS.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </label>
          <label className="flex flex-col gap-1.5 text-sm text-muted">
            Tags
            <input value={tags} onChange={(e) => setTags(e.target.value)} className="input text-text" />
          </label>
          <label className="flex flex-col gap-1.5 text-sm text-muted">
            Sammlung
            <select value={collectionId} onChange={(e) => setCollectionId(e.target.value)} className="input text-text">
              <option value="">Keine</option>
              {collections.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />
            Öffentlich (auf der Startseite zeigen)
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={aiGenerated} onChange={(e) => setAiGenerated(e.target.checked)} />
            Ergebnis ist KI-generiert
          </label>
        </section>
      </div>

      <div className="flex flex-col gap-5">
        <Panel title="Stil">
          <div className="grid grid-cols-3 gap-3">
            {STYLES.map((s) => {
              const Icon = s.icon;
              const active = style === s.key;
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => setStyle(active ? "" : s.key)}
                  className={`glass flex flex-col items-center gap-2 rounded-2xl p-3 text-sm transition ${active ? "glow-violet" : "hover:border-accent/40"}`}
                >
                  <span className={`grid h-12 w-full place-items-center rounded-xl bg-gradient-to-br ${s.bg}`}>
                    <Icon className="h-6 w-6 text-white" />
                  </span>
                  {s.key}
                </button>
              );
            })}
          </div>
        </Panel>

        <Panel title="Licht">
          <Slider label="Intensität" value={lightIntensity} onChange={setLightIntensity} />
          <div className="flex flex-wrap gap-2">
            {Object.keys(LIGHT).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setLight(light === key ? "" : key)}
                className={`chip ${light === key ? "chip-outline-active" : ""}`}
              >
                {key}
              </button>
            ))}
          </div>
        </Panel>

        <Panel title="Kamera">
          <div className="flex flex-wrap gap-2">
            {Object.keys(CAMERA).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => toggle(camera, key, setCamera)}
                className={`chip ${camera.includes(key) ? "chip-outline-active" : ""}`}
              >
                {key}
              </button>
            ))}
          </div>
        </Panel>

        <Panel title="Details">
          <Slider label="Intensität" value={detailIntensity} onChange={setDetailIntensity} />
          <div className="flex flex-wrap gap-2">
            {Object.keys(DETAILS).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => toggle(details, key, setDetails)}
                className={`chip ${details.includes(key) ? "chip-outline-active" : ""}`}
              >
                {details.includes(key) ? "✓ " : <Plus className="h-3 w-3" />}
                {key}
              </button>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}
