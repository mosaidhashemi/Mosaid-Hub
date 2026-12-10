/**
 * hub-inbox – nimmt Fotos, Videos, Texte und Links vom iPhone-Kurzbefehl (Teilen-Menü) an.
 *
 * POST https://<projekt>.supabase.co/functions/v1/hub-inbox
 *   Header:  x-api-key: mh_…   (API-Schlüssel mit Schreibrecht aus „KI & MCP“)
 *   Body:    multipart/form-data oder JSON mit
 *            file (Datei, mehrfach möglich) · text · url · title · ziel ("bibliothek" | "links")
 *
 * Antwort: JSON { ok, nachricht, url } – mit ?antwort=text nur die Meldung als Text.
 *
 * Läuft mit dem Secret Key der Edge Function (Speicher + Datenbank), prüft aber vorher den API-Schlüssel.
 */
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

const SITE = "https://mosaidhub.com";
const BUCKET = "media";
const MAX_BYTES = 50 * 1024 * 1024;

function secretKey() {
  try {
    const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    if (keys.default) return keys.default as string;
  } catch {
    // ältere Projekte: nur Service-Role-Key
  }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
}

function slugify(input: string) {
  const base = input
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
  return base || "eintrag";
}

function suffix() {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  return Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => chars[b % chars.length]).join("");
}

function safeFileName(name: string) {
  const dot = name.lastIndexOf(".");
  const ext = dot > 0 ? name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, "") : "";
  const stem = slugify(dot > 0 ? name.slice(0, dot) : name);
  return ext ? `${stem}.${ext}` : stem;
}

function typeFor(mime: string, name: string) {
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("audio/") || /\.(mp3|wav|m4a|aac|ogg|flac|opus)$/i.test(name)) return "music";
  return "data";
}

function titleFromText(text: string, fallback: string) {
  const words = text.replace(/\s+/g, " ").trim().split(" ").slice(0, 8).join(" ");
  return (words.length > 70 ? `${words.slice(0, 70)}…` : words) || fallback;
}

function domainOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

const MEDIA_LINK = /(youtube\.com|youtu\.be|vimeo\.com|spotify\.com|soundcloud\.com|music\.apple\.com|suno\.com)/i;
const MUSIC_LINK = /(spotify\.com|soundcloud\.com|music\.apple\.com|suno\.com)/i;

function guessBookmarkKind(url: string, title: string) {
  const text = `${url} ${title}`.toLowerCase();
  if (/(docs\.|\/docs|wiki|blog|medium\.com|substack|guide|tutorial|course|kurs|learn|academy|paper|arxiv|artikel|news)/.test(text)) return "wissen";
  if (/(app\.|\/app|tool|generator|\.ai\b|ai\b|studio|editor|converter|dashboard|login)/.test(text)) return "tool";
  return "website";
}

/** Titel/Bild einer Seite (kurz, mit Zeitlimit). */
async function pageMeta(url: string) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(6000), headers: { "User-Agent": "Mozilla/5.0 (CreativeHub)" } });
    if (!response.ok || !(response.headers.get("content-type") ?? "").includes("html")) return {};
    const html = (await response.text()).slice(0, 400_000);
    const meta = (key: string) =>
      html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]*content=["']([^"']*)["']`, "i"))?.[1] ??
      html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${key}["']`, "i"))?.[1] ??
      null;
    const clean = (value: string | null) =>
      value?.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim() || null;
    return {
      title: clean(meta("og:title")) ?? clean(html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? null),
      description: clean(meta("og:description") ?? meta("description")),
      image: clean(meta("og:image")),
    };
  } catch {
    return {};
  }
}

async function insertItem(admin: SupabaseClient, row: Record<string, unknown>, title: string) {
  const base = slugify(title);
  for (let attempt = 0; attempt < 4; attempt++) {
    const slug = attempt === 0 ? base : `${base}-${suffix()}`;
    const { error } = await admin.from("items").insert({ ...row, title, slug });
    if (!error) return slug;
    if (error.code !== "23505") throw new Error(error.message);
  }
  throw new Error("Kein freier Slug gefunden.");
}

Deno.serve(async (request) => {
  // ?antwort=text → nur die Meldung als Text (für „Mitteilung anzeigen“ im Kurzbefehl)
  const plain = new URL(request.url).searchParams.get("antwort") === "text";
  const json = (body: Record<string, unknown>, status = 200) =>
    plain
      ? new Response(String(body.nachricht ?? body.error ?? ""), { status, headers: { "Content-Type": "text/plain; charset=utf-8" } })
      : new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8" } });
  if (request.method !== "POST") return json({ error: "Bitte per POST senden." }, 405);

  const auth = request.headers.get("x-api-key") ?? request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, secretKey(), { auth: { persistSession: false } });
  const { data: scope } = await admin.rpc("api_key_scope", { p_key: auth.trim() });
  if (scope !== "write") return json({ error: "API-Schlüssel fehlt, ist falsch oder hat kein Schreibrecht." }, 401);

  // Eingaben lesen (Formular vom Kurzbefehl oder JSON)
  const files: File[] = [];
  let text = "";
  let url = "";
  let title = "";
  let target = "";
  const type = request.headers.get("content-type") ?? "";
  try {
    if (type.includes("multipart/form-data") || type.includes("application/x-www-form-urlencoded")) {
      const form = await request.formData();
      for (const [key, value] of form.entries()) {
        if (value instanceof File) {
          if (value.size > 0) files.push(value);
        } else if (key === "text") text = value;
        else if (key === "url") url = value;
        else if (key === "title") title = value;
        else if (key === "ziel") target = value;
      }
    } else {
      const body = await request.json();
      text = String(body.text ?? "");
      url = String(body.url ?? "");
      title = String(body.title ?? "");
      target = String(body.ziel ?? "");
    }
  } catch {
    return json({ error: "Inhalt konnte nicht gelesen werden." }, 400);
  }

  // Kurzbefehle schicken Text/Links manchmal als Datei: kleine Textdateien als Text lesen,
  // heruntergeladene Webseiten (HTML) ignorieren – der Link kommt im Textfeld
  for (const file of [...files]) {
    const kind = file.type.toLowerCase();
    const isTextFile = kind.startsWith("text/plain") || /\.(txt|url|webloc)$/i.test(file.name);
    if (kind.includes("html") || (isTextFile && file.size <= 200_000)) {
      files.splice(files.indexOf(file), 1);
      if (isTextFile && !kind.includes("html")) {
        const content = (await file.text()).trim();
        const linkInFile = content.match(/https?:\/\/[^\s"'<>]+/)?.[0];
        if (/\.(url|webloc)$/i.test(file.name) && linkInFile) url = url || linkInFile;
        else text = text ? `${text}\n${content}` : content;
      }
    }
  }

  text = text.trim();
  url = url.trim();
  title = title.trim();
  // Geteilter Text, der nur ein Link ist (oder einen enthält) → Link
  const linkInText = text.match(/https?:\/\/[^\s"'<>]+/)?.[0];
  if (!url && linkInText) {
    url = linkInText;
    text = text.replace(linkInText, "").trim();
  }
  if (url && !/^https?:\/\//i.test(url)) url = "";
  // Kurzer Kommentar zum Link (z. B. „Schau mal …“ oder der Videotitel) → bleibt ein Link, Text wird Notiz
  const note = !files.length && url && text && text.length <= 160 && !text.includes("\n") ? text : "";
  if (note) text = "";

  try {
    // 1) Dateien (Fotos, Videos, Audio …)
    if (files.length) {
      const saved: string[] = [];
      for (const [index, file] of files.slice(0, 10).entries()) {
        if (file.size > MAX_BYTES) return json({ error: `„${file.name}“ ist größer als 50 MB.` }, 413);
        const id = crypto.randomUUID();
        const name = file.name || `datei-${index + 1}`;
        const mime = file.type || "application/octet-stream";
        const path = `items/${id}/${Date.now()}-${safeFileName(name)}`;
        const { error: uploadError } = await admin.storage.from(BUCKET).upload(path, file, { contentType: mime, upsert: false });
        if (uploadError) throw new Error(`Upload fehlgeschlagen: ${uploadError.message}`);
        const stem = name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
        const itemTitle = title ? (files.length > 1 ? `${title} (${index + 1})` : title) : stem || "Vom iPhone";
        const slug = await insertItem(
          admin,
          { id, type: typeFor(mime, name), prompt: text || null, external_url: url || null, file_path: path, file_mime: mime, tags: ["iphone"], is_public: false },
          itemTitle,
        );
        saved.push(slug);
      }
      return json({ ok: true, art: "datei", anzahl: saved.length, nachricht: `${saved.length === 1 ? "Datei" : `${saved.length} Dateien`} gespeichert ✓`, url: `${SITE}/eintrag/${saved[0]}` });
    }

    // 2) Nur ein Link → „Wissen & Links“ (YouTube/Spotify & Co. → Bibliothek)
    if (url && !text) {
      const meta = await pageMeta(url);
      const pageTitle = (title || meta.title || domainOf(url)).slice(0, 200);
      const toLibrary = target === "bibliothek" || (target !== "links" && MEDIA_LINK.test(url));
      if (toLibrary) {
        const isMusic = MUSIC_LINK.test(url);
        const slug = await insertItem(
          admin,
          {
            type: isMusic ? "music" : "video",
            external_url: url,
            description: note || meta.description || null,
            thumb_path: isMusic && meta.image?.startsWith("https://") ? meta.image : null,
            tags: ["iphone"],
            is_public: false,
          },
          pageTitle,
        );
        return json({ ok: true, art: isMusic ? "musik" : "video", nachricht: `„${pageTitle}“ gespeichert ✓`, url: `${SITE}/eintrag/${slug}` });
      }
      const { data: existing } = await admin.from("bookmarks").select("id").eq("url", url).maybeSingle();
      if (existing) return json({ ok: true, art: "link", nachricht: "Ist schon in „Wissen & Links“ ✓", url: `${SITE}/links` });
      const { error } = await admin.from("bookmarks").insert({
        kind: guessBookmarkKind(url, pageTitle),
        url,
        title: pageTitle,
        description: meta.description?.slice(0, 500) ?? null,
        note: note || null,
        image_url: meta.image?.startsWith("https://") ? meta.image : null,
      });
      if (error) throw new Error(error.message);
      return json({ ok: true, art: "link", nachricht: `„${pageTitle}“ in Wissen & Links gespeichert ✓`, url: `${SITE}/links` });
    }

    // 3) Text → Prompt
    if (text) {
      const promptTitle = title || titleFromText(text, "Prompt vom iPhone");
      const slug = await insertItem(admin, { type: "prompt", prompt: text, external_url: url || null, tags: ["iphone"], is_public: false }, promptTitle);
      return json({ ok: true, art: "prompt", nachricht: `Prompt „${promptTitle}“ gespeichert ✓`, url: `${SITE}/eintrag/${slug}` });
    }

    return json({ error: "Nichts zum Speichern gefunden (Datei, Text oder Link senden)." }, 400);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : String(error) }, 500);
  }
});
