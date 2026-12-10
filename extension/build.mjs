/**
 * Baut die Browser-Erweiterung für Chrome/Edge/Brave/Arc und Firefox.
 *   npm run extension
 * Ergebnis: extension/dist/{chrome,firefox} und public/downloads/creative-hub-{chrome,firefox}.zip
 */
import { build } from "esbuild";
import { zipSync } from "fflate";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const ext = join(root, "extension");
const VERSION = "1.0.0";

// Öffentliche Supabase-Werte (stehen ohnehin im Website-Code) aus .env.local oder der Umgebung
function readEnv() {
  const env = { ...process.env };
  const file = join(root, ".env.local");
  if (existsSync(file)) {
    for (const line of readFileSync(file, "utf8").split("\n")) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (match && !env[match[1]]) env[match[1]] = match[2].replace(/^["']|["']$/g, "");
    }
  }
  return env;
}
const env = readEnv();
for (const key of ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"]) {
  if (!env[key]) throw new Error(`${key} fehlt (.env.local)`);
}
const SITE = (env.HUB_SITE_URL || "https://mosaidhub.com").replace(/\/$/, "");

const ICONS = { 16: "icons/icon-16.png", 32: "icons/icon-32.png", 48: "icons/icon-48.png", 128: "icons/icon-128.png" };

function manifest(target) {
  const base = {
    manifest_version: 3,
    name: "Creative Hub",
    short_name: "Creative Hub",
    version: VERSION,
    description: "Deine Creative-Hub-Bibliothek in jedem Tab: suchen, kopieren, ziehen – und Bilder, Texte & Links speichern.",
    homepage_url: SITE,
    icons: ICONS,
    action: { default_title: "Creative Hub öffnen", default_icon: { 16: ICONS[16], 32: ICONS[32] } },
    permissions: ["contextMenus", "storage", "notifications", "scripting", "activeTab", "clipboardWrite"],
    host_permissions: ["<all_urls>"],
  };
  if (target === "chrome") {
    return {
      ...base,
      minimum_chrome_version: "116",
      permissions: [...base.permissions, "sidePanel"],
      side_panel: { default_path: "panel.html" },
      background: { service_worker: "background.js" },
      commands: { _execute_action: { suggested_key: { default: "Alt+Shift+H" }, description: "Creative Hub öffnen" } },
    };
  }
  return {
    ...base,
    sidebar_action: { default_panel: "panel.html", default_title: "Creative Hub", default_icon: { 16: ICONS[16], 32: ICONS[32] }, open_at_install: false },
    background: { scripts: ["background.js"] },
    commands: { _execute_sidebar_action: { suggested_key: { default: "Alt+Shift+H" }, description: "Creative Hub öffnen" } },
    browser_specific_settings: {
      gecko: {
        id: "creative-hub@mosaidhub.com",
        strict_min_version: "128.0",
        // Gespeichert wird nur, was du selbst auswählst – in deine eigene Datenbank
        data_collection_permissions: { required: ["websiteContent"] },
      },
    },
  };
}

function listFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? listFiles(path) : [path];
  });
}

const define = {
  "process.env.NEXT_PUBLIC_SUPABASE_URL": JSON.stringify(env.NEXT_PUBLIC_SUPABASE_URL),
  "process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY": JSON.stringify(env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY),
  "process.env.HUB_SITE_URL": JSON.stringify(SITE),
  "process.env.NODE_ENV": '"production"',
};

const downloads = join(root, "public", "downloads");
mkdirSync(downloads, { recursive: true });

for (const target of ["chrome", "firefox"]) {
  const out = join(ext, "dist", target);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  await build({
    entryPoints: { background: join(ext, "src/background.ts"), panel: join(ext, "src/panel.ts") },
    outdir: out,
    bundle: true,
    minify: true,
    format: "iife",
    target: target === "chrome" ? "chrome116" : "firefox128",
    tsconfig: join(ext, "tsconfig.json"),
    define,
    legalComments: "none",
    logLevel: "warning",
  });
  cpSync(join(ext, "static"), out, { recursive: true });
  writeFileSync(join(out, "manifest.json"), JSON.stringify(manifest(target), null, 2));

  const files = {};
  for (const path of listFiles(out)) files[relative(out, path).split("\\").join("/")] = readFileSync(path);
  writeFileSync(join(downloads, `creative-hub-${target}.zip`), zipSync(files, { level: 9 }));
  console.log(`✓ ${target}: ${Object.keys(files).length} Dateien → public/downloads/creative-hub-${target}.zip`);
}
writeFileSync(join(downloads, "extension.json"), JSON.stringify({ version: VERSION, built: new Date().toISOString() }, null, 2));
