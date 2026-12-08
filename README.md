# Creative Hub

Persönliche Website + zentrale Datenbank für **Prompts, Bilder, Videos, Musik und Daten** – mit eigenem Video,
öffentlicher Galerie, Sammlungen, Remix-Versionsverlauf, Prompt-Studio, Musik-Player, Admin-Bereich und
Einbindung in beliebige andere Websites. Glas-Design mit Cyan→Violett-Verlauf in **Hell und Dunkel**.

- **Hell/Dunkel:** folgt beim ersten Besuch der Geräte-Einstellung; Umschalter oben (System → Hell → Dunkel),
  die Wahl wird im Browser gespeichert.
- **Musik:** Songs als MP3/WAV/M4A hochladen (mit Cover und Songtext) oder per Link (Spotify, SoundCloud,
  Suno, direkte MP3). Der **Musik-Player** unten läuft beim Stöbern weiter und startet nie von selbst.
  Der ♪-Knopf oben spielt „Meine Musik“ (Favoriten zuerst). Unterstützt Medientasten von Handy und PC.

- **Technik:** Next.js 16 (App Router) auf Vercel · Supabase (Postgres, Storage, Auth)
- **Supabase-Projekt:** `mosaid-hub` (`xotpunblytduwhpqzcnf`, Frankfurt)

## Seiten

| Pfad | Inhalt |
|---|---|
| `/` | Galerie mit Filter-Chips (Art, Tags), Suche, Profil/Video bzw. „Deine Aktivität“ |
| `/eintrag/<slug>` | Detailseite mit Medium, **Prompt Inspector** (kopieren, Remixen, Download) und **Remix-Baum & Versionsverlauf** |
| `/sammlungen`, `/sammlungen/<slug>` | Sammlungen („Mein Workspace“) – teilen und einbetten |
| `/favoriten` | Mit Stern markierte Einträge |
| `/studio` | **Prompt-Studio**: Stil, Licht, Kamera, Details per Klick → Variation speichern (Admin) |
| `/embed` | Schlanke Ansicht zum Einbetten in andere Websites |
| `/admin` | Verwaltung (Login): Liste aller Einträge, bearbeiten, veröffentlichen, löschen |
| `/admin/einbinden` | Schnipsel-Generator mit Vorschau |
| `/admin/einstellungen` | Profil, eigenes Video, API-Schlüssel |

Als Admin erscheint oben **„Neuer Beitrag“**: Dateien per Drag & Drop, Prompt, Modell, Sammlung –
„Veröffentlichen“ oder „Privat speichern“. Mehrere Dateien auf einmal ergeben mehrere Einträge.

Jeder Eintrag ist **privat**, bis du „Öffentlich sichtbar“ anhakst. Dateien liegen in einem privaten
Speicher und werden nur über kurzlebige, signierte Links ausgeliefert.

## In andere Websites einbinden

### 1. Script-Schnipsel (am einfachsten)

```html
<script src="https://DEINE-ADRESSE/embed.js" data-type="image" data-tag="marketing" data-limit="12"></script>
```

| Attribut | Werte |
|---|---|
| `data-type` | `prompt`, `image`, `video`, `music`, `data` (leer = alle) |
| `data-tag` | ein Tag, z. B. `marketing` |
| `data-collection` | Slug einer Sammlung, z. B. `kampagne-2026` |
| `data-q` | Suchbegriff |
| `data-limit` | Anzahl (1–100, Standard 12) |
| `data-featured` | `1` = nur Highlights |
| `data-theme` | `auto` (Standard, folgt dem Gerät des Besuchers), `light` oder `dark` |
| `data-target` | CSS-Selektor eines Containers, z. B. `#galerie` |

Das iframe passt seine Höhe automatisch an.

### 2. JSON-API

```
GET /api/v1/items?type=image&tag=marketing&collection=kampagne-2026&q=katze&featured=1&limit=24&offset=0
GET /api/v1/items/<slug>
```

Ohne Schlüssel: nur öffentliche Einträge (CORS offen, also auch direkt aus dem Browser nutzbar).

Mit API-Schlüssel (Admin → Einstellungen → API-Schlüssel) – **nur serverseitig verwenden**:

```bash
curl -H "Authorization: Bearer mh_..." "https://DEINE-ADRESSE/api/v1/items?include_private=true"
```

Neuen Eintrag anlegen (Schlüssel mit Schreibrecht), z. B. aus einer Automation:

```bash
curl -X POST "https://DEINE-ADRESSE/api/v1/items" \
  -H "Authorization: Bearer mh_..." -H "Content-Type: application/json" \
  -d '{"type":"image","title":"Neon-Stadt","prompt":"cyberpunk city at night","model":"Midjourney",
       "tags":["stadt","neon"],"file_url":"https://.../bild.png","is_public":true}'
```

Felder: `type`* (`prompt`, `image`, `video`, `music`, `data`), `title`*, `slug`, `description`, `prompt`,
`negative_prompt`, `model`, `params` (Objekt), `data` (beliebiges JSON), `lyrics` (Songtext), `tags`, `external_url`,
`file_url` (wird übernommen, max. 50 MB, z. B. eine MP3), `cover_url` (https-Link auf ein Cover), `is_public`, `is_featured`
(= Favorit), `parent_id` (Variation eines anderen Eintrags).

## Einrichtung

Umgebungsvariablen (siehe `.env.example`):

| Variable | Wofür |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase-Projekt-URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | öffentlicher Schlüssel (`sb_publishable_…`) |
| `SUPABASE_SECRET_KEY` | nur für API-Schlüssel-Funktionen (Supabase → Project Settings → API Keys) |
| `NEXT_PUBLIC_SITE_URL` | optional: feste Adresse, z. B. eigene Domain |
| `CRON_SECRET` | optional: schützt den täglichen Keepalive |

Supabase → Authentication → URL Configuration: **Site URL** auf die Vercel-Adresse setzen und
`https://DEINE-ADRESSE/auth/callback` als Redirect-URL eintragen.

Erstes Konto: unter `/admin/login` → „Einmalig registrieren“. Das **erste** Konto wird automatisch Admin.
Danach in Supabase → Authentication → Sign In / Providers → „Allow new users to sign up“ ausschalten.

Datenbankschema: `supabase/migrations/` (0001 Grundschema, 0002 Sammlungen & Versionen, 0003 Zeitstempel,
0004 Musik & Songtext).

Songs, die direkt mit der Website ausgeliefert werden, liegen in `public/musik/` (z. B. „Woodland Sanctuary“) und
sind als Eintrag mit `external_url = /musik/<datei>.mp3` und `thumb_path = /musik/<cover>.jpg` angelegt.

Der Markenname steht zentral in `lib/brand.ts`.

Ein täglicher Vercel-Cron (`/api/cron/keepalive`) verhindert, dass das kostenlose Supabase-Projekt pausiert.

## Entwicklung

```bash
npm install
npm run dev
```
