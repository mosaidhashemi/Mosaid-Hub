"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MEDIA_BUCKET } from "@/lib/env";
import { profileMediaUrl } from "@/lib/media";
import { createClient } from "@/lib/supabase/client";
import type { LegalInfo, Profile } from "@/lib/types";
import { safeFileName } from "@/lib/utils";

const MAX_BYTES = 50 * 1024 * 1024;

type LegalTextKey = Exclude<keyof LegalInfo, "private">;

const LEGAL_FIELDS: { key: LegalTextKey; label: string; placeholder?: string; wide?: boolean }[] = [
  { key: "name", label: "Vor- und Nachname *" },
  { key: "company", label: "Firma / Unternehmensname (falls vorhanden)" },
  { key: "street", label: "Straße und Hausnummer *" },
  { key: "zip_city", label: "PLZ und Ort *" },
  { key: "country", label: "Land", placeholder: "Deutschland" },
  { key: "email", label: "E-Mail für Anfragen *" },
  { key: "phone", label: "Telefon (empfohlen)" },
  { key: "vat_id", label: "USt-IdNr. (falls vorhanden)", placeholder: "DE…" },
  { key: "w_idnr", label: "Wirtschafts-IdNr. (falls vorhanden)" },
  {
    key: "responsible",
    label: "Verantwortlich für den Inhalt (§ 18 Abs. 2 MStV) – Name und Anschrift, falls abweichend",
    wide: true,
  },
];

function linksToText(links: Profile["links"]) {
  return links.map((l) => `${l.label} | ${l.url}`).join("\n");
}

function textToLinks(text: string) {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [label, ...rest] = line.split("|");
      const url = rest.join("|").trim() || label.trim();
      return { label: rest.length ? label.trim() : url, url };
    })
    .filter((l) => /^https?:\/\//.test(l.url) || l.url.startsWith("mailto:"));
}

export function ProfileForm({ profile }: { profile: Profile }) {
  const router = useRouter();
  const [name, setName] = useState(profile.name);
  const [tagline, setTagline] = useState(profile.tagline ?? "");
  const [bio, setBio] = useState(profile.bio ?? "");
  const [links, setLinks] = useState(linksToText(profile.links));
  const [videoUrl, setVideoUrl] = useState(profile.intro_video_url ?? "");
  const [legal, setLegal] = useState<LegalInfo>(profile.legal ?? {});
  const [githubUser, setGithubUser] = useState(profile.github_username ?? "");
  const [introAi, setIntroAi] = useState(profile.intro_video_ai ?? false);
  const [avatar, setAvatar] = useState<File | null>(null);
  const [video, setVideo] = useState<File | null>(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [removeVideo, setRemoveVideo] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [message, setMessage] = useState<{ kind: "error" | "ok"; text: string } | null>(null);

  async function upload(f: File, prefix: string) {
    const path = `profile/${prefix}-${Date.now()}-${safeFileName(f.name)}`;
    const { error } = await createClient()
      .storage.from(MEDIA_BUCKET)
      .upload(path, f, { contentType: f.type || undefined });
    if (error) throw new Error(`Upload fehlgeschlagen: ${error.message}`);
    return path;
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setMessage(null);
    for (const f of [avatar, video]) {
      if (f && f.size > MAX_BYTES) {
        return setMessage({ kind: "error", text: `„${f.name}“ ist größer als 50 MB. Nutze dafür einen YouTube-/Vimeo-Link.` });
      }
    }
    const supabase = createClient();
    const old: string[] = [];
    try {
      let avatarPath = profile.avatar_path;
      let videoPath = profile.intro_video_path;
      if (avatar) {
        setStatus("Profilbild wird hochgeladen …");
        if (avatarPath) old.push(avatarPath);
        avatarPath = await upload(avatar, "avatar");
      } else if (removeAvatar && avatarPath) {
        old.push(avatarPath);
        avatarPath = null;
      }
      if (video) {
        setStatus("Video wird hochgeladen …");
        if (videoPath) old.push(videoPath);
        videoPath = await upload(video, "video");
      } else if (removeVideo && videoPath) {
        old.push(videoPath);
        videoPath = null;
      }

      setStatus("Wird gespeichert …");
      const { error } = await supabase
        .from("profile")
        .update({
          name: name.trim() || "Mosaid",
          tagline: tagline.trim() || null,
          bio: bio.trim() || null,
          links: textToLinks(links),
          intro_video_url: videoUrl.trim() || null,
          avatar_path: avatarPath,
          intro_video_path: videoPath,
          legal: {
            ...Object.fromEntries(
              Object.entries(legal)
                .filter(([key]) => key !== "private")
                .map(([key, value]) => [key, String(value ?? "").trim()])
                .filter(([, value]) => value),
            ),
            ...(legal.private ? { private: true } : {}),
          },
          intro_video_ai: introAi,
          github_username: githubUser.trim().replace(/^@/, "") || null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", 1);
      if (error) throw new Error(error.message);
      if (old.length) await supabase.storage.from(MEDIA_BUCKET).remove(old);

      setAvatar(null);
      setVideo(null);
      setRemoveAvatar(false);
      setRemoveVideo(false);
      setMessage({ kind: "ok", text: "Gespeichert." });
      router.refresh();
    } catch (err) {
      setMessage({ kind: "error", text: (err as Error).message });
    } finally {
      setStatus(null);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="grid gap-4 md:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} className="input" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Untertitel
          <input value={tagline} onChange={(e) => setTagline(e.target.value)} className="input" />
        </label>
        <label className="flex flex-col gap-1 text-sm md:col-span-2">
          Über mich
          <textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={4} className="input" />
        </label>
        <label className="flex flex-col gap-1 text-sm md:col-span-2">
          Links (eine Zeile pro Link: <span className="font-mono text-xs">Name | https://…</span>)
          <textarea
            value={links}
            onChange={(e) => setLinks(e.target.value)}
            rows={3}
            placeholder={"Instagram | https://instagram.com/…\nWebsite | https://…"}
            className="input font-mono text-xs"
          />
        </label>
      </div>

      <div className="grid gap-4 rounded-2xl border border-line bg-surface-2/40 p-4 md:grid-cols-2">
        <div className="flex flex-col gap-2 text-sm">
          <span>Profilbild</span>
          {profile.avatar_path && !avatar && (
            <div className="flex items-center gap-3">
              <img
                src={profileMediaUrl("avatar", profile.updated_at)}
                alt=""
                className="h-14 w-14 rounded-full object-cover"
              />
              <label className="flex items-center gap-1 text-xs text-muted">
                <input type="checkbox" checked={removeAvatar} onChange={(e) => setRemoveAvatar(e.target.checked)} />
                entfernen
              </label>
            </div>
          )}
          <input type="file" accept="image/*" onChange={(e) => setAvatar(e.target.files?.[0] ?? null)} className="text-sm" />
        </div>
        <div className="flex flex-col gap-2 text-sm">
          <span>
            Mein Video (Upload) <span className="text-muted">max. 50 MB</span>
          </span>
          {profile.intro_video_path && !video && (
            <div className="flex items-center gap-3">
              <video
                src={profileMediaUrl("video", profile.updated_at)}
                className="h-14 w-24 rounded-lg object-cover"
                muted
              />
              <label className="flex items-center gap-1 text-xs text-muted">
                <input type="checkbox" checked={removeVideo} onChange={(e) => setRemoveVideo(e.target.checked)} />
                entfernen
              </label>
            </div>
          )}
          <input type="file" accept="video/*" onChange={(e) => setVideo(e.target.files?.[0] ?? null)} className="text-sm" />
        </div>
        <label className="flex flex-col gap-1 text-sm md:col-span-2">
          …oder Video-Link (YouTube/Vimeo oder direkte MP4) – wird genutzt, wenn kein Video hochgeladen ist
          <input
            type="url"
            value={videoUrl}
            onChange={(e) => setVideoUrl(e.target.value)}
            placeholder="https://www.youtube.com/watch?v=…"
            className="input"
          />
        </label>
        <label className="flex items-center gap-2 text-sm md:col-span-2">
          <input type="checkbox" checked={introAi} onChange={(e) => setIntroAi(e.target.checked)} />
          Mein Video ist KI-generiert (wird als „KI-generiert“ gekennzeichnet)
        </label>
      </div>

      <fieldset className="grid gap-4 rounded-2xl border border-line p-4 md:grid-cols-2">
        <legend className="px-2 text-sm font-semibold">Rechtliches (Impressum) &amp; GitHub</legend>
        <p className="text-xs leading-relaxed text-muted md:col-span-2">
          Diese Angaben erscheinen öffentlich auf der Seite <Link href="/impressum" className="text-accent hover:underline">
            /impressum
          </Link>.
          Eine ladungsfähige Anschrift ist Pflicht, sobald die Seite geschäftsmäßig ist (z. B. Verkauf, Affiliate-Links,
          Werbung). Ein Postfach reicht nicht.
        </p>
        <label className="flex items-start gap-2 text-sm md:col-span-2">
          <input
            type="checkbox"
            className="mt-1"
            checked={Boolean(legal.private)}
            onChange={(e) => setLegal({ ...legal, private: e.target.checked })}
          />
          <span>
            Private, nicht-kommerzielle Website <span className="text-muted">(Impressum und Datenschutz werden dafür
            angepasst – bei Verkauf, Werbung oder Affiliate-Links wieder ausschalten)</span>
          </span>
        </label>
        {LEGAL_FIELDS.map((field) => (
          <label key={field.key} className={`flex flex-col gap-1 text-sm ${field.wide ? "md:col-span-2" : ""}`}>
            {field.label}
            <input
              value={legal[field.key] ?? ""}
              onChange={(e) => setLegal({ ...legal, [field.key]: e.target.value })}
              placeholder={field.placeholder}
              className="input"
            />
          </label>
        ))}
        <label className="flex flex-col gap-1 text-sm">
          GitHub-Nutzername (für den Repo-Import)
          <input value={githubUser} onChange={(e) => setGithubUser(e.target.value)} placeholder="octocat" className="input" />
        </label>
      </fieldset>

      {message && (
        <p
          className={`rounded-lg border p-3 text-sm ${message.kind === "error" ? "border-danger/40 text-danger" : "border-success/40 text-success"}`}
        >
          {message.text}
        </p>
      )}
      <div>
        <button type="submit" disabled={status !== null} className="btn btn-primary">
          {status ?? "Profil speichern"}
        </button>
      </div>
    </form>
  );
}
