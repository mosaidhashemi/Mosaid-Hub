"use client";

import { RefreshCw, Star } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LanguageDot } from "@/components/CodePreview";
import { createItem } from "@/lib/client-items";
import { parseGitHubUrl } from "@/lib/github";
import { fetchReadme, fetchRepo, fetchUserRepos, type GitHubRepo } from "@/lib/link-info";
import { createClient } from "@/lib/supabase/client";

export type ImportedRepo = { id: string; slug: string; title: string; external_url: string | null };

const keyOf = (url: string | null | undefined) => (url ?? "").toLowerCase().replace(/\/+$/, "").replace(/\.git$/, "");

export function RepoImporter({ initialUser, imported }: { initialUser: string; imported: ImportedRepo[] }) {
  const router = useRouter();
  const [user, setUser] = useState(initialUser);
  const [repos, setRepos] = useState<GitHubRepo[] | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [showForks, setShowForks] = useState(false);
  const [withReadme, setWithReadme] = useState(true);
  const [isPublic, setIsPublic] = useState(true);
  const [status, setStatus] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const busy = status !== null;

  const importedByUrl = new Map(imported.map((r) => [keyOf(r.external_url), r]));
  const visible = (repos ?? []).filter((r) => showForks || !r.fork);

  async function load(event?: React.FormEvent) {
    event?.preventDefault();
    setError(null);
    setMessage(null);
    setStatus("Lade Repos …");
    try {
      const list = await fetchUserRepos(user);
      setRepos(list);
      setSelected([]);
      // GitHub-Namen im Profil merken (für die nächste Aktualisierung)
      if (user.trim() !== initialUser) {
        await createClient().from("profile").update({ github_username: user.trim() }).eq("id", 1);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setStatus(null);
    }
  }

  async function importSelected() {
    setError(null);
    setMessage(null);
    const supabase = createClient();
    const chosen = visible.filter((r) => selected.includes(r.url));
    try {
      for (const [index, repo] of chosen.entries()) {
        setStatus(`Importiere ${index + 1}/${chosen.length} …`);
        const ref = parseGitHubUrl(repo.url);
        const readme = withReadme && ref ? await fetchReadme(ref) : "";
        await createItem(supabase, {
          type: "repo",
          title: repo.name,
          description: repo.description,
          external_url: repo.url,
          tags: repo.topics.slice(0, 20),
          data: repo.data,
          body_md: readme || null,
          is_public: isPublic,
        });
      }
      setSelected([]);
      setMessage(`${chosen.length} Repo${chosen.length === 1 ? "" : "s"} importiert.`);
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setStatus(null);
    }
  }

  /** Sterne, Sprache, README usw. der bereits importierten Repos neu von GitHub holen. */
  async function refreshImported() {
    setError(null);
    setMessage(null);
    const supabase = createClient();
    const list = imported.filter((r) => parseGitHubUrl(r.external_url));
    try {
      for (const [index, item] of list.entries()) {
        setStatus(`Aktualisiere ${index + 1}/${list.length} …`);
        const ref = parseGitHubUrl(item.external_url)!;
        const repo = await fetchRepo(ref);
        const readme = await fetchReadme(ref);
        const { error: updateError } = await supabase
          .from("items")
          .update({ data: repo.data, body_md: readme || null })
          .eq("id", item.id);
        if (updateError) throw new Error(updateError.message);
      }
      setMessage(`${list.length} Repo${list.length === 1 ? "" : "s"} aktualisiert.`);
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setStatus(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={load} className="glass flex flex-wrap items-end gap-3 rounded-[24px] p-5">
        <label className="flex min-w-[220px] flex-1 flex-col gap-1.5 text-sm text-muted">
          GitHub-Nutzername
          <input value={user} onChange={(e) => setUser(e.target.value)} placeholder="z. B. octocat" className="input text-text" />
        </label>
        <button type="submit" disabled={busy || !user.trim()} className="btn btn-gradient">
          Repos laden
        </button>
        {imported.length > 0 && (
          <button type="button" onClick={refreshImported} disabled={busy} className="btn btn-glass">
            <RefreshCw className="h-4 w-4" /> Importierte aktualisieren ({imported.length})
          </button>
        )}
      </form>

      {status && <p className="text-sm text-accent">{status}</p>}
      {message && <p className="text-sm text-success">{message}</p>}
      {error && <p className="rounded-xl border border-danger/40 p-3 text-sm text-danger">{error}</p>}

      {repos && (
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            <span className="text-muted">
              {visible.length} Repos · {selected.length} ausgewählt
            </span>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={showForks} onChange={(e) => setShowForks(e.target.checked)} /> Forks zeigen
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={withReadme} onChange={(e) => setWithReadme(e.target.checked)} /> README mitladen
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} /> öffentlich sichtbar
            </label>
            <button
              type="button"
              onClick={() =>
                setSelected(
                  selected.length ? [] : visible.filter((r) => !importedByUrl.has(keyOf(r.url))).map((r) => r.url),
                )
              }
              className="btn btn-glass btn-sm"
            >
              {selected.length ? "Auswahl aufheben" : "Alle neuen auswählen"}
            </button>
            <button
              type="button"
              onClick={importSelected}
              disabled={busy || selected.length === 0}
              className="btn btn-gradient btn-sm ml-auto"
            >
              Ausgewählte importieren
            </button>
          </div>

          {visible.length === 0 && <p className="text-sm text-muted">Keine öffentlichen Repos gefunden.</p>}

          <ul className="grid gap-3 md:grid-cols-2">
            {visible.map((repo) => {
              const existing = importedByUrl.get(keyOf(repo.url));
              const checked = selected.includes(repo.url);
              return (
                <li key={repo.url} className={`glass flex gap-3 rounded-2xl p-4 ${checked ? "glow-cyan" : ""}`}>
                  <input
                    type="checkbox"
                    className="mt-1"
                    aria-label={`${repo.name} auswählen`}
                    disabled={Boolean(existing)}
                    checked={checked}
                    onChange={() => setSelected(checked ? selected.filter((u) => u !== repo.url) : [...selected, repo.url])}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-mono text-sm text-accent">{repo.data.full_name}</span>
                      {repo.fork && <span className="chip !px-2 !py-0 text-[10px]">Fork</span>}
                      {repo.data.archived && <span className="chip !px-2 !py-0 text-[10px]">archiviert</span>}
                    </div>
                    {repo.description && <p className="mt-1 line-clamp-2 text-[13px] text-muted">{repo.description}</p>}
                    <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-muted">
                      {repo.data.language && <LanguageDot language={repo.data.language} />}
                      <span className="inline-flex items-center gap-1">
                        <Star className="h-3.5 w-3.5" /> {repo.data.stars}
                      </span>
                      {existing && (
                        <Link href={`/eintrag/${existing.slug}`} className="text-success hover:underline">
                          ✓ bereits im Hub
                        </Link>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
