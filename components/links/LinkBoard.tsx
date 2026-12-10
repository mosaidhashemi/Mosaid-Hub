"use client";

/* eslint-disable @next/next/no-img-element */
import { BookOpen, ExternalLink, Globe, Pencil, Plus, Search, Star, Trash2, Wrench, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ColorPicker, PICKER_COLORS } from "@/components/ui/ColorPicker";
import {
  BOOKMARK_KIND_LABELS,
  domainOf,
  guessBookmarkKind,
  STARTER_CATEGORIES,
  type Bookmark,
  type BookmarkKind,
  type LinkCategory,
} from "@/lib/bookmarks";
import { createClient } from "@/lib/supabase/client";

const KIND_ICONS: Record<BookmarkKind, React.ElementType> = { website: Globe, tool: Wrench, wissen: BookOpen };
const NEW_CATEGORY = "__neu__";

type Draft = {
  id?: string;
  kind: BookmarkKind;
  url: string;
  title: string;
  description: string;
  note: string;
  imageUrl: string | null;
  faviconUrl: string | null;
  categoryId: string;
  favorite: boolean;
  newName: string;
  newColor: string;
  newEmoji: string;
};

type Preview = { title: string | null; description: string | null; image: string | null; favicon: string | null };

function blankDraft(kind: BookmarkKind, categoryId: string, url = ""): Draft {
  return {
    kind,
    url,
    title: "",
    description: "",
    note: "",
    imageUrl: null,
    faviconUrl: null,
    categoryId,
    favorite: false,
    newName: "",
    newColor: PICKER_COLORS[0],
    newEmoji: "",
  };
}

function Favicon({ src, fallback, color }: { src: string | null; fallback: string; color: string }) {
  const [failed, setFailed] = useState(false);
  if (src && !failed) {
    return <img src={src} alt="" className="h-5 w-5 shrink-0 rounded" onError={() => setFailed(true)} loading="lazy" />;
  }
  return (
    <span className="grid h-5 w-5 shrink-0 place-items-center rounded text-[10px] font-bold text-white" style={{ background: color }}>
      {fallback.slice(0, 1).toUpperCase()}
    </span>
  );
}

export function LinkBoard({
  categories,
  bookmarks,
  kind,
  sharedUrl,
  startOpen = false,
}: {
  categories: LinkCategory[];
  bookmarks: Bookmark[];
  /** Aktive Art – null = alle */
  kind: BookmarkKind | null;
  /** Über „Teilen“ (Handy) oder ?neu= geöffneter Link */
  sharedUrl: string | null;
  /** Formular gleich öffnen (Kurzbefehl „Link speichern“) */
  startOpen?: boolean;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  // Über „Teilen“ bzw. Kurzbefehl geöffnet: Formular gleich mit dem Link anzeigen
  const [draft, setDraft] = useState<Draft | null>(() =>
    sharedUrl || startOpen ? blankDraft(kind ?? "website", categories[0]?.id ?? "", sharedUrl ?? "") : null,
  );
  const [kindTouched, setKindTouched] = useState(false);
  const [loadingPreview, setLoadingPreview] = useState(Boolean(sharedUrl));
  const [editCategory, setEditCategory] = useState<LinkCategory | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sharedHandled = useRef(false);

  const categoryById = new Map(categories.map((c) => [c.id, c]));
  const q = query.trim().toLowerCase();
  const visible = bookmarks.filter(
    (b) =>
      (!kind || b.kind === kind) &&
      (!categoryFilter || b.category_id === categoryFilter) &&
      (!q || `${b.title} ${b.description ?? ""} ${b.note ?? ""} ${domainOf(b.url)}`.toLowerCase().includes(q)),
  );
  const groups = [
    ...categories.map((c) => ({ category: c as LinkCategory | null, items: visible.filter((b) => b.category_id === c.id) })),
    { category: null, items: visible.filter((b) => !b.category_id || !categoryById.has(b.category_id)) },
  ].filter((g) => g.items.length > 0);

  function emptyDraft(url = ""): Draft {
    return blankDraft(kind ?? "website", categoryFilter ?? categories[0]?.id ?? "", url);
  }

  function open(bookmark: Bookmark | null) {
    setError(null);
    setKindTouched(Boolean(bookmark) || Boolean(kind));
    setDraft(
      bookmark
        ? {
            ...emptyDraft(bookmark.url),
            id: bookmark.id,
            kind: bookmark.kind,
            title: bookmark.title,
            description: bookmark.description ?? "",
            note: bookmark.note ?? "",
            imageUrl: bookmark.image_url,
            faviconUrl: bookmark.favicon_url,
            categoryId: bookmark.category_id ?? "",
            favorite: bookmark.is_favorite,
          }
        : emptyDraft(),
    );
  }

  /** Link einfügen → Titel, Beschreibung, Bild und Symbol der Seite übernehmen */
  function loadPreview(url: string) {
    if (!/^https?:\/\//.test(url.trim())) return;
    setLoadingPreview(true);
    void applyPreview(url);
  }

  async function applyPreview(url: string) {
    const trimmed = url.trim();
    try {
      const response = await fetch(`/api/link-preview?url=${encodeURIComponent(trimmed)}`);
      const data = (await response.json()) as Preview & { error?: string };
      setDraft((current) => {
        const d = current;
        if (!d) return null;
        const title = d.title || data.title || domainOf(trimmed);
        return {
          ...d,
          url: trimmed,
          title,
          description: d.description || data.description || "",
          imageUrl: d.imageUrl ?? data.image ?? null,
          faviconUrl: d.faviconUrl ?? data.favicon ?? null,
          kind: kindTouched ? d.kind : guessBookmarkKind(trimmed, title),
        };
      });
    } catch {
      setDraft((current) => current && { ...current, title: current.title || domainOf(trimmed) });
    } finally {
      setLoadingPreview(false);
    }
  }

  // Über „Teilen“ geöffnet: Formular mit dem Link vorbelegen
  useEffect(() => {
    if ((!sharedUrl && !startOpen) || sharedHandled.current) return;
    sharedHandled.current = true;
    if (sharedUrl) void applyPreview(sharedUrl);
    router.replace("/links");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sharedUrl, startOpen]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!draft) return;
    setError(null);
    const url = draft.url.trim();
    if (!/^https?:\/\//.test(url)) return setError("Bitte einen Link mit https:// eingeben.");
    setBusy(true);
    const supabase = createClient();
    try {
      let categoryId: string | null = draft.categoryId && draft.categoryId !== NEW_CATEGORY ? draft.categoryId : null;
      if (draft.categoryId === NEW_CATEGORY) {
        if (!draft.newName.trim()) throw new Error("Bitte einen Namen für die neue Kategorie eingeben.");
        const { data, error: categoryError } = await supabase
          .from("link_categories")
          .insert({ name: draft.newName.trim(), color: draft.newColor, emoji: draft.newEmoji.trim() || null, sort: categories.length })
          .select("id")
          .single();
        if (categoryError) throw new Error(categoryError.code === "23505" ? "Diese Kategorie gibt es schon." : categoryError.message);
        categoryId = data.id as string;
      }
      const row = {
        kind: draft.kind,
        url,
        title: (draft.title.trim() || domainOf(url)).slice(0, 200),
        description: draft.description.trim() || null,
        note: draft.note.trim() || null,
        image_url: draft.imageUrl?.startsWith("https://") ? draft.imageUrl : null,
        favicon_url: draft.faviconUrl,
        category_id: categoryId,
        is_favorite: draft.favorite,
        updated_at: new Date().toISOString(),
      };
      const { error: saveError } = draft.id
        ? await supabase.from("bookmarks").update(row).eq("id", draft.id)
        : await supabase.from("bookmarks").insert(row);
      if (saveError) throw new Error(saveError.message);
      setDraft(null);
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(bookmark: Bookmark) {
    if (!confirm(`„${bookmark.title}“ löschen?`)) return;
    await createClient().from("bookmarks").delete().eq("id", bookmark.id);
    router.refresh();
  }

  async function toggleFavorite(bookmark: Bookmark) {
    await createClient().from("bookmarks").update({ is_favorite: !bookmark.is_favorite }).eq("id", bookmark.id);
    router.refresh();
  }

  async function addStarterCategories() {
    setBusy(true);
    const existing = new Set(categories.map((c) => c.name));
    const { error: insertError } = await createClient()
      .from("link_categories")
      .insert(STARTER_CATEGORIES.filter((c) => !existing.has(c.name)));
    setBusy(false);
    if (insertError) return setError(insertError.message);
    router.refresh();
  }

  async function saveCategory(event: React.FormEvent) {
    event.preventDefault();
    if (!editCategory) return;
    const { error: updateError } = await createClient()
      .from("link_categories")
      .update({ name: editCategory.name.trim(), color: editCategory.color, emoji: editCategory.emoji?.trim() || null })
      .eq("id", editCategory.id);
    if (updateError) return setError(updateError.message);
    setEditCategory(null);
    router.refresh();
  }

  async function deleteCategory(category: LinkCategory) {
    if (!confirm(`Kategorie „${category.name}“ löschen? Die Links bleiben erhalten (ohne Kategorie).`)) return;
    await createClient().from("link_categories").delete().eq("id", category.id);
    setEditCategory(null);
    if (categoryFilter === category.id) setCategoryFilter(null);
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted">Wissen & Links</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">{kind ? BOOKMARK_KIND_LABELS[kind].plural : "Link-Bibliothek"}</h1>
          <p className="mt-1 text-sm text-muted">
            {visible.length} {visible.length === 1 ? "Link" : "Links"} · nach Kategorien sortiert
          </p>
        </div>
        <button type="button" onClick={() => open(null)} className="btn btn-gradient">
          <Plus className="h-4 w-4" strokeWidth={2.5} /> Link speichern
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Link href="/links" className={`chip ${!kind ? "chip-active" : ""}`}>
          Alle <span className="opacity-70">{bookmarks.length}</span>
        </Link>
        {(Object.keys(BOOKMARK_KIND_LABELS) as BookmarkKind[]).map((k) => {
          const Icon = KIND_ICONS[k];
          const active = kind === k;
          const meta = BOOKMARK_KIND_LABELS[k];
          return (
            <Link
              key={k}
              href={`/links?art=${k}`}
              className="chip"
              style={active ? { background: meta.color, borderColor: meta.color, color: "white" } : undefined}
            >
              <Icon className="h-4 w-4" style={active ? undefined : { color: meta.color }} />
              {meta.plural} <span className="opacity-70">{bookmarks.filter((b) => b.kind === k).length}</span>
            </Link>
          );
        })}
        <label className="relative ml-auto min-w-[200px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Links durchsuchen …"
            className="input !rounded-full !py-2 !pl-10 text-sm"
            aria-label="Links durchsuchen"
          />
        </label>
      </div>

      {categories.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCategoryFilter(null)}
            className={`chip !px-3 !py-1 text-xs ${!categoryFilter ? "chip-outline-active" : ""}`}
          >
            Alle Kategorien
          </button>
          {categories.map((c) => {
            const active = categoryFilter === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategoryFilter(active ? null : c.id)}
                className="chip !px-3 !py-1 text-xs"
                style={{ borderColor: `${c.color}99`, background: active ? c.color : `${c.color}1f`, color: active ? "white" : undefined }}
              >
                {c.emoji && <span>{c.emoji}</span>}
                {c.name}
              </button>
            );
          })}
        </div>
      )}

      {error && !draft && <p className="rounded-xl border border-danger/40 p-3 text-sm text-danger">{error}</p>}

      {categories.length === 0 && bookmarks.length === 0 && (
        <div className="glass flex flex-col items-center gap-4 rounded-[24px] px-6 py-12 text-center">
          <div className="flex gap-3">
            {(Object.keys(BOOKMARK_KIND_LABELS) as BookmarkKind[]).map((k) => {
              const Icon = KIND_ICONS[k];
              return (
                <span key={k} className="grid h-12 w-12 place-items-center rounded-2xl text-white" style={{ background: BOOKMARK_KIND_LABELS[k].color }}>
                  <Icon className="h-6 w-6" />
                </span>
              );
            })}
          </div>
          <p className="text-lg font-semibold">Deine Sammlung für Websites, Tools und Wissen</p>
          <p className="max-w-md text-sm text-muted">
            Link einfügen genügt: Titel, Beschreibung, Vorschaubild und Symbol der Seite werden automatisch übernommen. Ordne
            alles in farbige Kategorien.
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <button type="button" onClick={addStarterCategories} disabled={busy} className="btn btn-gradient">
              Start-Kategorien anlegen ({STARTER_CATEGORIES.length})
            </button>
            <button type="button" onClick={() => open(null)} className="btn btn-glass">
              <Plus className="h-4 w-4" /> Ersten Link speichern
            </button>
          </div>
        </div>
      )}

      {(categories.length > 0 || bookmarks.length > 0) && groups.length === 0 && (
        <p className="glass rounded-[24px] p-6 text-center text-sm text-muted">
          {q ? `Nichts gefunden für „${query}“.` : "Hier ist noch nichts – speichere oben deinen ersten Link."}
        </p>
      )}

      {groups.map(({ category, items }) => {
        const color = category?.color ?? "#64748b";
        return (
          <section key={category?.id ?? "ohne"} className="flex flex-col gap-3">
            <div className="flex items-center gap-3 rounded-2xl px-4 py-2.5" style={{ background: `linear-gradient(90deg, ${color}38, ${color}08 70%, transparent)` }}>
              <span className="h-6 w-1.5 rounded-full" style={{ background: color }} />
              <h2 className="flex-1 text-lg font-semibold">
                {category?.emoji && <span className="mr-1.5">{category.emoji}</span>}
                {category?.name ?? "Ohne Kategorie"}
                <span className="ml-2 text-sm font-normal text-muted">{items.length}</span>
              </h2>
              {category && (
                <button type="button" onClick={() => setEditCategory({ ...category })} className="btn btn-glass !p-2" title="Kategorie bearbeiten">
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {editCategory && category && editCategory.id === category.id && (
              <form onSubmit={saveCategory} className="glass flex flex-wrap items-end gap-3 rounded-2xl p-4">
                <label className="flex flex-col gap-1 text-sm">
                  Name
                  <input value={editCategory.name} onChange={(e) => setEditCategory({ ...editCategory, name: e.target.value })} className="input" required />
                </label>
                <label className="flex w-24 flex-col gap-1 text-sm">
                  Emoji
                  <input value={editCategory.emoji ?? ""} onChange={(e) => setEditCategory({ ...editCategory, emoji: e.target.value })} className="input" maxLength={8} />
                </label>
                <ColorPicker value={editCategory.color} onChange={(c) => setEditCategory({ ...editCategory, color: c })} />
                <div className="flex gap-2">
                  <button type="submit" className="btn btn-primary">Speichern</button>
                  <button type="button" onClick={() => deleteCategory(category)} className="btn btn-danger">Löschen</button>
                  <button type="button" onClick={() => setEditCategory(null)} className="btn btn-ghost">Abbrechen</button>
                </div>
              </form>
            )}

            <ul className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
              {items.map((b) => {
                const KindIcon = KIND_ICONS[b.kind];
                const domain = domainOf(b.url);
                return (
                  <li key={b.id} className="glass glow-hover group relative flex flex-col overflow-hidden rounded-2xl" style={{ borderColor: `${color}55` }}>
                    <span className="absolute inset-y-0 left-0 z-10 w-1" style={{ background: color }} />
                    <a href={b.url} target="_blank" rel="noopener" className="block">
                      {b.image_url ? (
                        <img src={b.image_url} alt="" className="aspect-[1.91/1] w-full object-cover" loading="lazy" />
                      ) : (
                        <div className="grid aspect-[6/1] w-full place-items-center" style={{ background: `linear-gradient(135deg, ${color}33, transparent)` }}>
                          <KindIcon className="h-7 w-7 opacity-60" style={{ color }} />
                        </div>
                      )}
                    </a>
                    <div className="flex flex-1 flex-col gap-1.5 p-3 pl-4">
                      <div className="flex items-center gap-2 text-xs text-muted">
                        <Favicon src={b.favicon_url} fallback={domain} color={color} />
                        <span className="truncate">{domain}</span>
                        <span
                          className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold text-white"
                          style={{ background: BOOKMARK_KIND_LABELS[b.kind].color }}
                        >
                          <KindIcon className="h-3 w-3" /> {BOOKMARK_KIND_LABELS[b.kind].singular}
                        </span>
                      </div>
                      <a href={b.url} target="_blank" rel="noopener" className="line-clamp-2 font-semibold leading-snug hover:text-accent">
                        {b.is_favorite && <Star className="mr-1 inline h-3.5 w-3.5 -translate-y-px fill-amber-300 text-amber-300" />}
                        {b.title}
                      </a>
                      {b.description && <p className="line-clamp-2 text-xs leading-snug text-muted">{b.description}</p>}
                      {b.note && <p className="rounded-lg bg-sunken px-2 py-1 text-xs leading-snug">{b.note}</p>}
                      <div className="mt-auto flex items-center gap-1 pt-1">
                        <a href={b.url} target="_blank" rel="noopener" className="btn btn-glass btn-sm">
                          Öffnen <ExternalLink className="h-3 w-3" />
                        </a>
                        <span className="ml-auto flex gap-1 opacity-70 transition group-hover:opacity-100">
                          <button type="button" onClick={() => toggleFavorite(b)} className="btn btn-glass !p-1.5" title="Favorit">
                            <Star className={`h-3.5 w-3.5 ${b.is_favorite ? "fill-amber-300 text-amber-300" : ""}`} />
                          </button>
                          <button type="button" onClick={() => open(b)} className="btn btn-glass !p-1.5" title="Bearbeiten">
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button type="button" onClick={() => remove(b)} className="btn btn-glass !p-1.5" title="Löschen">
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
          className="hub-dialog fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/55 p-4 backdrop-blur-sm"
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
            <h2 className="text-xl font-bold">{draft.id ? "Link bearbeiten" : "Link speichern"}</h2>

            <label className="flex flex-col gap-1 text-sm">
              Link *
              <input
                type="url"
                value={draft.url}
                onChange={(e) => setDraft({ ...draft, url: e.target.value })}
                onBlur={(e) => !draft.id && loadPreview(e.target.value)}
                onPaste={(e) => {
                  const text = e.clipboardData.getData("text").trim();
                  if (/^https?:\/\//.test(text) && !draft.id) setTimeout(() => loadPreview(text), 0);
                }}
                placeholder="https://…"
                className="input"
                required
                autoFocus={!draft.url}
              />
              {loadingPreview && <span className="text-xs text-accent">Lese die Seite aus …</span>}
            </label>

            {(draft.imageUrl || draft.title) && (
              <div className="flex gap-3 rounded-2xl border border-line p-2">
                {draft.imageUrl && <img src={draft.imageUrl} alt="" className="h-16 w-28 shrink-0 rounded-xl object-cover" />}
                <div className="min-w-0 text-xs text-muted">
                  <p className="truncate font-semibold text-text">{draft.title}</p>
                  <p className="line-clamp-2">{draft.description}</p>
                  {draft.imageUrl && (
                    <button type="button" onClick={() => setDraft({ ...draft, imageUrl: null })} className="mt-1 underline">
                      Bild entfernen
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(BOOKMARK_KIND_LABELS) as BookmarkKind[]).map((k) => {
                const Icon = KIND_ICONS[k];
                const active = draft.kind === k;
                const meta = BOOKMARK_KIND_LABELS[k];
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      setDraft({ ...draft, kind: k });
                      setKindTouched(true);
                    }}
                    className="flex flex-col items-center gap-1 rounded-2xl border p-3 text-sm font-medium transition"
                    style={{ borderColor: active ? meta.color : "rgba(127,127,127,0.25)", background: active ? `${meta.color}26` : undefined }}
                  >
                    <Icon className="h-5 w-5" style={{ color: meta.color }} />
                    {meta.singular}
                  </button>
                );
              })}
            </div>

            <label className="flex flex-col gap-1 text-sm">
              Titel
              <input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} className="input" placeholder="wird automatisch ausgefüllt" />
            </label>

            <label className="flex flex-col gap-1 text-sm">
              Kategorie
              <select value={draft.categoryId} onChange={(e) => setDraft({ ...draft, categoryId: e.target.value })} className="input">
                <option value="">Ohne Kategorie</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.emoji ? `${c.emoji} ` : ""}
                    {c.name}
                  </option>
                ))}
                <option value={NEW_CATEGORY}>+ Neue Kategorie …</option>
              </select>
            </label>
            {draft.categoryId === NEW_CATEGORY && (
              <div className="grid gap-3 rounded-2xl border border-line p-3 sm:grid-cols-[minmax(0,1fr)_5rem]">
                <label className="flex flex-col gap-1 text-sm">
                  Name der Kategorie
                  <input value={draft.newName} onChange={(e) => setDraft({ ...draft, newName: e.target.value })} placeholder="z. B. Recht, Finanzen, Fotografie" className="input" />
                </label>
                <label className="flex flex-col gap-1 text-sm">
                  Emoji
                  <input value={draft.newEmoji} onChange={(e) => setDraft({ ...draft, newEmoji: e.target.value })} placeholder="📌" className="input" maxLength={8} />
                </label>
                <div className="sm:col-span-2">
                  <ColorPicker value={draft.newColor} onChange={(c) => setDraft({ ...draft, newColor: c })} />
                </div>
              </div>
            )}

            <label className="flex flex-col gap-1 text-sm">
              Notiz (optional)
              <textarea
                value={draft.note}
                onChange={(e) => setDraft({ ...draft, note: e.target.value })}
                rows={2}
                placeholder="Wofür ist das gut? Was ist das Wichtigste?"
                className="input"
              />
            </label>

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
