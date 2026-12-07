# Mosaid Hub

Persönliche Website + zentrale Datenbank für **Prompts, Bilder, Videos und Daten** – mit eigenem Video,
öffentlicher Bibliothek, Admin-Bereich und Einbindung in beliebige andere Websites.

- **Technik:** Next.js 16 (App Router) auf Vercel · Supabase (Postgres, Storage, Auth)
- **Supabase-Projekt:** `mosaid-hub` (`xotpunblytduwhpqzcnf`, Frankfurt)

## Seiten

| Pfad | Inhalt |
|---|---|
| `/` | Startseite mit deinem Video, Bio, Links und Highlights |
| `/bibliothek` | Öffentliche Bibliothek mit Filter (Art, Tag) und Suche |
| `/eintrag/<slug>` | Detailseite mit Medium, Prompt (kopierbar), Parametern, Daten |
| `/embed` | Schlanke Ansicht zum Einbetten in andere Websites |
| `/admin` | Verwaltung (Login): Einträge anlegen, bearbeiten, veröffentlichen, löschen |
| `/admin/einbinden` | Schnipsel-Generator mit Vorschau |
| `/admin/einstellungen` | Profil, eigenes Video, API-Schlüssel |

Jeder Eintrag ist **privat**, bis du „Öffentlich sichtbar“ anhakst. Dateien liegen in einem privaten
Speicher und werden nur über kurzlebige, signierte Links ausgeliefert.

## In andere Websites einbinden

### 1. Script-Schnipsel (am einfachsten)

```html
<script src="https://DEINE-ADRESSE/embed.js" data-type="image" data-tag="marketing" data-limit="12"></script>
```

| Attribut | Werte |
|---|---|
| `data-type` | `prompt`, `image`, `video`, `data` (leer = alle) |
| `data-tag` | ein Tag, z. B. `marketing` |
| `data-q` | Suchbegriff |
| `data-limit` | Anzahl (1–100, Standard 12) |
| `data-featured` | `1` = nur Highlights |
| `data-theme` | `dark` (Standard) oder `light` |
| `data-target` | CSS-Selektor eines Containers, z. B. `#galerie` |

Das iframe passt seine Höhe automatisch an.

### 2. JSON-API

```
GET /api/v1/items?type=image&tag=marketing&q=katze&featured=1&limit=24&offset=0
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

Felder: `type`*, `title`*, `slug`, `description`, `prompt`, `negative_prompt`, `model`, `params` (Objekt),
`data` (beliebiges JSON), `tags`, `external_url`, `file_url` (wird übernommen, max. 50 MB), `is_public`, `is_featured`.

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

Datenbankschema: `supabase/migrations/0001_init.sql`.

Ein täglicher Vercel-Cron (`/api/cron/keepalive`) verhindert, dass das kostenlose Supabase-Projekt pausiert.

## Entwicklung

```bash
npm install
npm run dev
```
