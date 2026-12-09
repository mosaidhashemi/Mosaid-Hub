"use client";

/* eslint-disable @next/next/no-img-element */
import { ExternalLink, Mic, Pencil, Plus, Star, Trash2, Users, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PlayButton } from "@/components/music/PlayButton";
import { mimeFor } from "@/lib/client-items";
import {
  guessKind,
  guessName,
  KIND_LABELS,
  NICHE_COLORS,
  platformOf,
  STARTER_NICHES,
  type Creator,
  type CreatorKind,
  type Niche,
} from "@/lib/creators";
import { MEDIA_BUCKET } from "@/lib/env";
import { fetchLinkInfo } from "@/lib/link-info";
import type { Track } from "@/lib/music";
import { createClient } from "@/lib/supabase/client";
import { safeFileName } from "@/lib/utils";

const KIND_ICONS: Record<CreatorKind, React.ElementType> = { stimme: Mic, influencer: Users, youtube: PlayIcon };

function PlayIcon(props: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
      <path d="M21.6 7.2a2.7 2.7 0 0 0-1.9-1.9C18 4.8 12 4.8 12 4.8s-6 0-7.7.5A2.7 2.7 0 0 0 2.4 7.2 28 28 0 0 0 1.9 12a28 28 0 0 0 .5 4.8 2.7 2.7 0 0 0 1.9 1.9c1.7.5 7.7.5 7.7.5s6 0 7.7-.5a2.7 2.7 0 0 0 1.9-1.9 28 28 0 0 0 .5-4.8 28 28 0 0 0-.5-4.8ZM10 15V9l5.2 3L10 15Z" />
    </svg>
  );
}

function PlatformBadge({ url, platform }: { url: string | null; platform: string | null }) {
  const p = platformOf(url, platform);
  if (!p) return null;
  return (
    <span
      className="inline-flex h-5 items-center rounded-md px-1.5 text-[10px] font-bold uppercase tracking-wide text-white ring-1 ring-white/25"
      style={{ background: p.color }}
      title={p.label}
    >
      {p.short}
    </span>
  );
}

type Draft = {
  id?: string;
  kind: CreatorKind;
  name: string;
  url: string;
  nicheId: string;
  note: string;
  thumbUrl: string | null;
  favorite: boolean;
  audio: File | null;
  oldAudio: string | null;
  newNicheName: string;
  newNicheColor: string;
  newNicheEmoji: string;
};

function draftFrom(creator: Creator | null, kind: CreatorKind, nicheId: string): Draft {
  return {
    id: creator?.id,
    kind: creator?.kind ?? kind,
    name: creator?.name ?? "",
    url: creator?.url ?? "",
    nicheId: creator?.niche_id ?? nicheId,
    note: creator?.note ?? "",
    thumbUrl: creator?.thumb_url ?? null,
    favorite: creator?.is_favorite ?? false,
    audio: null,
    oldAudio: creator?.audio_path ?? null,
    newNicheName: "",
    newNicheColor: NICHE_COLORS[0],
    newNicheEmoji: "",
  };
}

const NEW_NICHE = "__neu__";

export function CreatorBoard({
  niches,
  creators,
  audioUrls,
  kind,
}: {
  niches: Niche[];
  creators: Creator[];
  audioUrls: Record<string, string>;
  /** Aktive Art (Stimmen / Influencer / YouTube) – null = alle */
  kind: CreatorKind | null;
}) {
  const router = useRouter();
  const [nicheFilter, setNicheFilter] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [kindTouched, setKindTouched] = useState(false);
  const [editNiche, setEditNiche] = useState<Niche | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nicheById = new Map(niches.map((n) => [n.id, n]));
  const visible = creators.filter((c) => (!kind || c.kind === kind) && (!nicheFilter || c.niche_id === nicheFilter));
  const groups = [
    ...niches.map((n) => ({ niche: n as Niche | null, items: visible.filter((c) => c.niche_id === n.id) })),
    { niche: null, items: visible.filter((c) => !c.niche_id || !nicheById.has(c.niche_id)) },
  ].filter((g) => g.items.length > 0);

  // Stimmproben als Warteschlange für den Player
  const tracks: Track[] = visible
    .filter((c) => c.audio_path && audioUrls[c.audio_path])
    .map((c) => ({
      id: `creator-${c.id}`,
      title: c.name,
      src: audioUrls[c.audio_path!],
      cover: c.thumb_url,
      href: "/creator?art=stimme",
      subtitle: c.niche_id ? (nicheById.get(c.niche_id)?.name ?? "Stimme") : "Stimme",
    }));

  function open(creator: Creator | null) {
    setError(null);
    setKindTouched(Boolean(creator) || Boolean(kind));
    setDraft(draftFrom(creator, kind ?? "influencer", nicheFilter ?? niches[0]?.id ?? ""));
  }

  async function detect(url: string) {
    if (!draft || !/^https?:\/\//.test(url.trim())) return;
    const next = { ...draft, url: url.trim() };
    if (!kindTouched) next.kind = guessKind(next.url);
    if (!next.name.trim()) next.name = guessName(next.url);
    setDraft(next);
    // YouTube-Video: Titel, Kanal und Vorschaubild übernehmen
    if (platformOf(next.url)?.key === "youtube" && /watch|youtu\.be|shorts/.test(next.url)) {
      const info = await fetchLinkInfo(next.url);
      if (info) {
        setDraft((d) =>
          d && {
            ...d,
            name: d.name && d.name !== guessName(next.url) ? d.name : (info.title ?? d.name),
            note: d.note || (info.author ? `Kanal: ${info.author}` : ""),
            thumbUrl: info.thumbnail ?? d.thumbUrl,
          },
        );
      }
    }
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!draft) return;
    setError(null);
    if (!draft.name.trim()) return setError("Bitte einen Namen eingeben.");
    if (draft.url.trim() && !/^https?:\/\//.test(draft.url.trim())) return setError("Der Link muss mit https:// beginnen.");
    setBusy(true);
    const supabase = createClient();
    try {
      let nicheId: string | null = draft.nicheId && draft.nicheId !== NEW_NICHE ? draft.nicheId : null;
      if (draft.nicheId === NEW_NICHE) {
        if (!draft.newNicheName.trim()) throw new Error("Bitte einen Namen für die neue Nische eingeben.");
        const { data, error: nicheError } = await supabase
          .from("niches")
          .insert({
            name: draft.newNicheName.trim(),
            color: draft.newNicheColor,
            emoji: draft.newNicheEmoji.trim() || null,
            sort: niches.length,
          })
          .select("id")
          .single();
        if (nicheError) throw new Error(nicheError.code === "23505" ? "Diese Nische gibt es schon." : nicheError.message);
        nicheId = data.id as string;
      }

      const id = draft.id ?? crypto.randomUUID();
      let audioPath = draft.oldAudio;
      let audioMime: string | null | undefined;
      if (draft.audio) {
        const path = `creators/${id}/${Date.now()}-${safeFileName(draft.audio.name)}`;
        const { error: uploadError } = await supabase.storage
          .from(MEDIA_BUCKET)
          .upload(path, draft.audio, { contentType: mimeFor(draft.audio) });
        if (uploadError) throw new Error(`Upload fehlgeschlagen: ${uploadError.message}`);
        audioPath = path;
        audioMime = mimeFor(draft.audio);
      }

      const row = {
        kind: draft.kind,
        name: draft.name.trim(),
        url: draft.url.trim() || null,
        platform: platformOf(draft.url.trim())?.key ?? null,
        niche_id: nicheId,
        note: draft.note.trim() || null,
        thumb_url: draft.thumbUrl,
        is_favorite: draft.favorite,
        audio_path: audioPath,
        ...(audioMime !== undefined ? { audio_mime: audioMime } : {}),
        updated_at: new Date().toISOString(),
      };
      const { error: saveError } = draft.id
        ? await supabase.from("creators").update(row).eq("id", draft.id)
        : await supabase.from("creators").insert({ ...row, id });
      if (saveError) throw new Error(saveError.message);
      if (draft.audio && draft.oldAudio) await supabase.storage.from(MEDIA_BUCKET).remove([draft.oldAudio]);

      setDraft(null);
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(creator: Creator) {
    if (!confirm(`„${creator.name}“ löschen?`)) return;
    const supabase = createClient();
    await supabase.from("creators").delete().eq("id", creator.id);
    if (creator.audio_path) await supabase.storage.from(MEDIA_BUCKET).remove([creator.audio_path]);
    router.refresh();
  }

  async function toggleFavorite(creator: Creator) {
    await createClient().from("creators").update({ is_favorite: !creator.is_favorite }).eq("id", creator.id);
    router.refresh();
  }

  async function addStarterNiches() {
    setBusy(true);
    const existing = new Set(niches.map((n) => n.name));
    const rows = STARTER_NICHES.filter((n) => !existing.has(n.name));
    const { error: insertError } = await createClient().from("niches").insert(rows);
    setBusy(false);
    if (insertError) return setError(insertError.message);
    router.refresh();
  }

  async function saveNiche(event: React.FormEvent) {
    event.preventDefault();
    if (!editNiche) return;
    const { error: updateError } = await createClient()
      .from("niches")
      .update({ name: editNiche.name.trim(), color: editNiche.color, emoji: editNiche.emoji?.trim() || null })
      .eq("id", editNiche.id);
    if (updateError) return setError(updateError.message);
    setEditNiche(null);
    router.refresh();
  }

  async function deleteNiche(niche: Niche) {
    if (!confirm(`Nische „${niche.name}“ löschen? Die Einträge bleiben erhalten (ohne Nische).`)) return;
    await createClient().from("niches").delete().eq("id", niche.id);
    setEditNiche(null);
    if (nicheFilter === niche.id) setNicheFilter(null);
    router.refresh();
  }

  const title = kind ? KIND_LABELS[kind].plural : "Stimmen & Creator";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted">Inspiration</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
          <p className="mt-1 text-sm text-muted">
            {visible.length} {visible.length === 1 ? "Eintrag" : "Einträge"} · nach Nischen sortiert
          </p>
        </div>
        <button type="button" onClick={() => open(null)} className="btn btn-gradient">
          <Plus className="h-4 w-4" strokeWidth={2.5} /> Hinzufügen
        </button>
      </div>

      {/* Art: Alle / Stimmen / Influencer / YouTube */}
      <div className="flex flex-wrap gap-2">
        <Link href="/creator" className={`chip ${!kind ? "chip-active" : ""}`}>
          Alle <span className="opacity-70">{creators.length}</span>
        </Link>
        {(Object.keys(KIND_LABELS) as CreatorKind[]).map((k) => {
          const Icon = KIND_ICONS[k];
          const active = kind === k;
          return (
            <Link
              key={k}
              href={`/creator?art=${k}`}
              className="chip"
              style={active ? { background: KIND_LABELS[k].color, borderColor: KIND_LABELS[k].color, color: "white" } : undefined}
            >
              <Icon className="h-4 w-4" style={active ? undefined : { color: KIND_LABELS[k].color }} />
              {KIND_LABELS[k].plural} <span className="opacity-70">{creators.filter((c) => c.kind === k).length}</span>
            </Link>
          );
        })}
      </div>

      {/* Nischen als farbige Filter */}
      {niches.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setNicheFilter(null)} className={`chip !px-3 !py-1 text-xs ${!nicheFilter ? "chip-outline-active" : ""}`}>
            Alle Nischen
          </button>
          {niches.map((n) => {
            const active = nicheFilter === n.id;
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => setNicheFilter(active ? null : n.id)}
                className="chip !px-3 !py-1 text-xs"
                style={{
                  borderColor: `${n.color}99`,
                  background: active ? n.color : `${n.color}1f`,
                  color: active ? "white" : undefined,
                }}
              >
                {n.emoji && <span>{n.emoji}</span>}
                {n.name}
              </button>
            );
          })}
        </div>
      )}

      {error && !draft && <p className="rounded-xl border border-danger/40 p-3 text-sm text-danger">{error}</p>}

      {niches.length === 0 && creators.length === 0 && (
        <div className="glass flex flex-col items-center gap-4 rounded-[24px] px-6 py-12 text-center">
          <div className="flex gap-3">
            {(Object.keys(KIND_LABELS) as CreatorKind[]).map((k) => {
              const Icon = KIND_ICONS[k];
              return (
                <span key={k} className="grid h-12 w-12 place-items-center rounded-2xl text-white" style={{ background: KIND_LABELS[k].color }}>
                  <Icon className="h-6 w-6" />
                </span>
              );
            })}
          </div>
          <p className="text-lg font-semibold">Sammle Stimmen, Influencer und YouTube-Links</p>
          <p className="max-w-md text-sm text-muted">
            Ordne sie nach Nischen mit eigener Farbe. Link einfügen genügt: Plattform, Name und bei YouTube-Videos auch Titel und
            Vorschaubild werden automatisch erkannt.
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <button type="button" onClick={addStarterNiches} disabled={busy} className="btn btn-gradient">
              Start-Nischen anlegen ({STARTER_NICHES.length})
            </button>
            <button type="button" onClick={() => open(null)} className="btn btn-glass">
              <Plus className="h-4 w-4" /> Ersten Eintrag hinzufügen
            </button>
          </div>
        </div>
      )}

      {niches.length > 0 && groups.length === 0 && (
        <p className="glass rounded-[24px] p-6 text-center text-sm text-muted">Hier ist noch nichts – füge oben etwas hinzu.</p>
      )}

      {groups.map(({ niche, items }) => {
        const color = niche?.color ?? "#64748b";
        return (
          <section key={niche?.id ?? "ohne"} className="flex flex-col gap-3">
            <div
              className="flex items-center gap-3 rounded-2xl px-4 py-2.5"
              style={{ background: `linear-gradient(90deg, ${color}38, ${color}08 70%, transparent)` }}
            >
              <span className="h-6 w-1.5 rounded-full" style={{ background: color }} />
              <h2 className="flex-1 text-lg font-semibold">
                {niche?.emoji && <span className="mr-1.5">{niche.emoji}</span>}
                {niche?.name ?? "Ohne Nische"}
                <span className="ml-2 text-sm font-normal text-muted">{items.length}</span>
              </h2>
              {niche && (
                <button type="button" onClick={() => setEditNiche({ ...niche })} className="btn btn-glass !p-2" title="Nische bearbeiten">
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {editNiche && niche && editNiche.id === niche.id && (
              <form onSubmit={saveNiche} className="glass flex flex-wrap items-end gap-3 rounded-2xl p-4">
                <label className="flex flex-col gap-1 text-sm">
                  Name
                  <input value={editNiche.name} onChange={(e) => setEditNiche({ ...editNiche, name: e.target.value })} className="input" required />
                </label>
                <label className="flex w-24 flex-col gap-1 text-sm">
                  Emoji
                  <input value={editNiche.emoji ?? ""} onChange={(e) => setEditNiche({ ...editNiche, emoji: e.target.value })} className="input" maxLength={8} />
                </label>
                <ColorPicker value={editNiche.color} onChange={(c) => setEditNiche({ ...editNiche, color: c })} />
                <div className="flex gap-2">
                  <button type="submit" className="btn btn-primary">Speichern</button>
                  <button type="button" onClick={() => deleteNiche(niche)} className="btn btn-danger">Löschen</button>
                  <button type="button" onClick={() => setEditNiche(null)} className="btn btn-ghost">Abbrechen</button>
                </div>
              </form>
            )}

            <ul className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
              {items.map((c) => {
                const KindIcon = KIND_ICONS[c.kind];
                const trackIndex = tracks.findIndex((t) => t.id === `creator-${c.id}`);
                return (
                  <li
                    key={c.id}
                    className="glass glow-hover group relative flex gap-3 overflow-hidden rounded-2xl p-3"
                    style={{ borderColor: `${color}55` }}
                  >
                    <span className="absolute inset-y-0 left-0 w-1" style={{ background: color }} />
                    {c.thumb_url ? (
                      <img src={c.thumb_url} alt="" className="h-16 w-24 shrink-0 rounded-xl object-cover" loading="lazy" />
                    ) : (
                      <span
                        className="grid h-16 w-16 shrink-0 place-items-center rounded-full text-xl font-bold text-white"
                        style={{ background: `linear-gradient(135deg, ${color}, ${KIND_LABELS[c.kind].color})` }}
                      >
                        {c.name.replace(/^@/, "").slice(0, 1).toUpperCase()}
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <KindIcon className="h-3.5 w-3.5 shrink-0" style={{ color: KIND_LABELS[c.kind].color }} />
                        <PlatformBadge url={c.url} platform={c.platform} />
                        {c.is_favorite && <Star className="h-3.5 w-3.5 fill-amber-300 text-amber-300" />}
                      </div>
                      <p className="mt-1 truncate font-semibold">{c.name}</p>
                      {c.note && <p className="line-clamp-2 text-xs leading-snug text-muted">{c.note}</p>}
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {trackIndex >= 0 && <PlayButton tracks={tracks} index={trackIndex} variant="pill" />}
                        {c.url && (
                          <a href={c.url} target="_blank" rel="noopener" className="btn btn-glass btn-sm">
                            Öffnen <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                        <span className="ml-auto flex gap-1 opacity-70 transition group-hover:opacity-100">
                          <button type="button" onClick={() => toggleFavorite(c)} className="btn btn-glass !p-1.5" title="Favorit">
                            <Star className={`h-3.5 w-3.5 ${c.is_favorite ? "fill-amber-300 text-amber-300" : ""}`} />
                          </button>
                          <button type="button" onClick={() => open(c)} className="btn btn-glass !p-1.5" title="Bearbeiten">
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button type="button" onClick={() => remove(c)} className="btn btn-glass !p-1.5" title="Löschen">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

      {draft && (
        <div
          className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/55 p-4 backdrop-blur-sm"
          onMouseDown={(e) => e.target === e.currentTarget && !busy && setDraft(null)}
        >
          <form onSubmit={save} className="glass-frame relative flex w-full max-w-xl flex-col gap-4 rounded-[26px] p-6">
            <button
              type="button"
              onClick={() => setDraft(null)}
              className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-full border border-line text-muted hover:text-text"
              aria-label="Schließen"
            >
              <X className="h-4 w-4" />
            </button>
            <h2 className="text-xl font-bold">{draft.id ? "Bearbeiten" : "Hinzufügen"}</h2>

            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(KIND_LABELS) as CreatorKind[]).map((k) => {
                const Icon = KIND_ICONS[k];
                const active = draft.kind === k;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      setDraft({ ...draft, kind: k });
                      setKindTouched(true);
                    }}
                    className="flex flex-col items-center gap-1 rounded-2xl border p-3 text-sm font-medium transition"
                    style={{
                      borderColor: active ? KIND_LABELS[k].color : "var(--color-line, rgba(255,255,255,0.12))",
                      background: active ? `${KIND_LABELS[k].color}26` : undefined,
                    }}
                  >
                    <Icon className="h-5 w-5" style={{ color: KIND_LABELS[k].color }} />
                    {KIND_LABELS[k].singular}
                  </button>
                );
              })}
            </div>

            <label className="flex flex-col gap-1 text-sm">
              Link (Profil, Kanal, Video oder Stimme)
              <input
                type="url"
                value={draft.url}
                onChange={(e) => setDraft({ ...draft, url: e.target.value })}
                onBlur={(e) => detect(e.target.value)}
                onPaste={(e) => {
                  const text = e.clipboardData.getData("text");
                  if (/^https?:\/\//.test(text.trim())) setTimeout(() => detect(text), 0);
                }}
                placeholder="https://www.youtube.com/@kanal · instagram.com/name · elevenlabs.io/…"
                className="input"
              />
              {draft.url && (
                <span className="flex items-center gap-2 text-xs text-muted">
                  <PlatformBadge url={draft.url} platform={null} /> erkannt
                </span>
              )}
            </label>

            <div className="flex gap-3">
              {draft.thumbUrl && <img src={draft.thumbUrl} alt="" className="h-16 w-24 shrink-0 rounded-xl object-cover" />}
              <label className="flex flex-1 flex-col gap-1 text-sm">
                Name *
                <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className="input" required />
              </label>
            </div>

            <label className="flex flex-col gap-1 text-sm">
              Nische / Thema
              <select value={draft.nicheId} onChange={(e) => setDraft({ ...draft, nicheId: e.target.value })} className="input">
                <option value="">Ohne Nische</option>
                {niches.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.emoji ? `${n.emoji} ` : ""}
                    {n.name}
                  </option>
                ))}
                <option value={NEW_NICHE}>+ Neue Nische …</option>
              </select>
            </label>
            {draft.nicheId === NEW_NICHE && (
              <div className="grid gap-3 rounded-2xl border border-line p-3 sm:grid-cols-[minmax(0,1fr)_5rem]">
                <label className="flex flex-col gap-1 text-sm">
                  Name der Nische
                  <input
                    value={draft.newNicheName}
                    onChange={(e) => setDraft({ ...draft, newNicheName: e.target.value })}
                    placeholder="z. B. Fitness, Finanzen, Gaming"
                    className="input"
                  />
                </label>
                <label className="flex flex-col gap-1 text-sm">
                  Emoji
                  <input
                    value={draft.newNicheEmoji}
                    onChange={(e) => setDraft({ ...draft, newNicheEmoji: e.target.value })}
                    placeholder="🎯"
                    className="input"
                    maxLength={8}
                  />
                </label>
                <div className="sm:col-span-2">
                  <ColorPicker value={draft.newNicheColor} onChange={(c) => setDraft({ ...draft, newNicheColor: c })} />
                </div>
              </div>
            )}

            <label className="flex flex-col gap-1 text-sm">
              Notiz (optional)
              <textarea
                value={draft.note}
                onChange={(e) => setDraft({ ...draft, note: e.target.value })}
                rows={2}
                placeholder={draft.kind === "stimme" ? "z. B. warm, tief, Deutsch – gut für Erklärvideos" : "Warum interessant? Themen, Stil …"}
                className="input"
              />
            </label>

            {draft.kind === "stimme" && (
              <label className="flex flex-col gap-1 text-sm">
                Stimmprobe (MP3/WAV/M4A, optional)
                <input
                  type="file"
                  accept="audio/*,.mp3,.wav,.m4a"
                  onChange={(e) => setDraft({ ...draft, audio: e.target.files?.[0] ?? null })}
                  className="text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-surface-2 file:px-3 file:py-1.5 file:text-text"
                />
                {draft.oldAudio && !draft.audio && <span className="text-xs text-muted">Vorhandene Stimmprobe bleibt erhalten.</span>}
              </label>
            )}

            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={draft.favorite} onChange={(e) => setDraft({ ...draft, favorite: e.target.checked })} />
              Favorit (steht oben)
            </label>

            {error && <p className="rounded-lg border border-danger/40 p-3 text-sm text-danger">{error}</p>}
            <div className="flex gap-2">
              <button type="submit" disabled={busy} className="btn btn-gradient flex-1">
                {busy ? "Speichert …" : "Speichern"}
              </button>
              <button type="button" onClick={() => setDraft(null)} disabled={busy} className="btn btn-glass">
                Abbrechen
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function ColorPicker({ value, onChange }: { value: string; onChange: (color: string) => void }) {
  return (
    <div className="flex flex-col gap-1 text-sm">
      Farbe
      <div className="flex flex-wrap gap-1.5">
        {NICHE_COLORS.map((color) => (
          <button
            key={color}
            type="button"
            onClick={() => onChange(color)}
            className={`h-7 w-7 rounded-full border-2 transition ${value === color ? "scale-110 border-white" : "border-transparent"}`}
            style={{ background: color }}
            aria-label={`Farbe ${color}`}
          />
        ))}
      </div>
    </div>
  );
}
