/**
 * Seitenleiste der Erweiterung: anmelden, Bibliothek durchsuchen, Prompts/Bilder/Links kopieren
 * oder in andere Seiten ziehen – und Dateien, Bilder, Texte und Links per Drag & Drop speichern.
 */
import { MODEL_SUGGESTIONS, titleFrom } from "@/lib/client-items";
import { domainOf } from "@/lib/bookmarks";
import { copyImageToClipboard, copyText, dragHasContent, isEmptyPayload, readTransfer, type TransferPayload } from "@/lib/transfer";
import { TYPE_LABELS, type Item, type ItemType } from "@/lib/types";
import {
  checkAdmin,
  currentUser,
  entryUrl,
  fetchPageMeta,
  fileFromUrl,
  hub,
  isMediaLink,
  listCollections,
  PAGE_SIZE,
  previewsFor,
  saveBookmark,
  saveFile,
  saveMediaLink,
  savePrompt,
  searchBookmarks,
  searchItems,
  SITE_URL,
  tabPageMeta,
  type Bookmark,
  type PageMeta,
  type Preview,
  type SaveResult,
} from "./hub";

// ---------- kleine DOM-Helfer ----------

type Attrs = Record<string, string | boolean | number | EventListener | undefined | null>;
type Child = Node | string | null | undefined | false;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith("on") && typeof value === "function") node.addEventListener(key.slice(2).toLowerCase(), value);
    else if (key === "class") node.className = String(value);
    else if (value === true) node.setAttribute(key, "");
    else node.setAttribute(key, String(value));
  }
  for (const child of children) if (child) node.append(child);
  return node;
}

const app = document.getElementById("app") as HTMLElement;

// ---------- Zustand ----------

type Tab = "all" | ItemType | "links";
const TABS: { id: Tab; label: string }[] = [
  { id: "all", label: "Alle" },
  { id: "prompt", label: TYPE_LABELS.prompt.plural },
  { id: "image", label: TYPE_LABELS.image.plural },
  { id: "video", label: TYPE_LABELS.video.plural },
  { id: "music", label: TYPE_LABELS.music.plural },
  { id: "links", label: "Links" },
];
const ICONS: Record<string, string> = { prompt: "✦", image: "🖼", video: "🎬", music: "♫", data: "📄", repo: "⌥", skill: "🧩" };

const state = {
  q: "",
  tab: "all" as Tab,
  items: [] as Item[],
  bookmarks: [] as Bookmark[],
  previews: new Map<string, Preview>(),
  loading: false,
  hasMore: false,
  collections: [] as { id: string; name: string }[],
  request: 0,
};

let internalDrag = false;

// ---------- Rückmeldungen ----------

function toast(message: string, link?: { label: string; url: string }, isError = false) {
  document.querySelector(".toast")?.remove();
  const node = el(
    "div",
    { class: `toast${isError ? " error" : ""}`, role: "status" },
    el("span", {}, message),
    link ? el("a", { href: link.url, target: "_blank", rel: "noopener" }, link.label) : null,
  );
  document.body.append(node);
  setTimeout(() => node.remove(), isError ? 6000 : 3500);
}

function flash(button: HTMLButtonElement, text: string) {
  const before = button.textContent;
  button.textContent = text;
  setTimeout(() => (button.textContent = before), 1400);
}

// ---------- Anmelden ----------

function renderLogin(message?: string) {
  const email = el("input", { type: "email", placeholder: "E-Mail", autocomplete: "email", required: true });
  const password = el("input", { type: "password", placeholder: "Passwort", autocomplete: "current-password", required: true });
  const submit = el("button", { type: "submit", class: "btn primary" }, "Anmelden");
  const error = el("p", { class: "error-text" }, message ?? "");

  const form = el(
    "form",
    {
      class: "login",
      onsubmit: (async (event: Event) => {
        event.preventDefault();
        submit.disabled = true;
        submit.textContent = "Melde an …";
        error.textContent = "";
        const { error: authError } = await hub().auth.signInWithPassword({ email: email.value.trim(), password: password.value });
        if (authError) {
          submit.disabled = false;
          submit.textContent = "Anmelden";
          error.textContent = /invalid/i.test(authError.message) ? "E-Mail oder Passwort falsch." : authError.message;
          return;
        }
        if (!(await checkAdmin())) {
          await hub().auth.signOut();
          renderLogin("Dieses Konto hat keinen Zugriff auf den Hub.");
          return;
        }
        void start();
      }) as EventListener,
    },
    el("div", { class: "brand big" }, el("img", { src: "icons/icon-48.png", alt: "" }), el("div", {}, el("strong", {}, "CREATIVE "), "HUB")),
    el("p", { class: "muted" }, "Melde dich mit deinem Hub-Konto an. Danach hast du deine Bibliothek in jedem Tab griffbereit."),
    email,
    password,
    submit,
    error,
    el("a", { href: `${SITE_URL}/admin/login`, target: "_blank", rel: "noopener", class: "muted small" }, "Passwort vergessen?"),
  );
  app.replaceChildren(form);
  email.focus();
}

// ---------- Hauptansicht ----------

const listNode = el("ul", { class: "list" });
const moreButton = el("button", { type: "button", class: "btn ghost more" }, "Mehr laden");
const dropBar = el("div", { class: "drop" });
const permissionBanner = el("div", { class: "banner", hidden: true });

function renderMain() {
  const search = el("input", {
    type: "search",
    placeholder: "Bibliothek durchsuchen …",
    value: state.q,
    "aria-label": "Suchen",
  });
  let timer: ReturnType<typeof setTimeout> | undefined;
  search.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      state.q = search.value;
      void load(true);
    }, 250);
  });

  const tabs = el("nav", { class: "tabs" });
  for (const tab of TABS) {
    tabs.append(
      el(
        "button",
        {
          type: "button",
          class: `tab${state.tab === tab.id ? " active" : ""}`,
          onclick: (() => {
            state.tab = tab.id;
            tabs.querySelectorAll(".tab").forEach((node) => node.classList.toggle("active", node.textContent === tab.label));
            void load(true);
          }) as EventListener,
        },
        tab.label,
      ),
    );
  }

  dropBar.replaceChildren(
    el("div", { class: "drop-text" }, el("strong", {}, "Hierher ziehen"), " oder ", el("kbd", {}, navigator.platform.includes("Mac") ? "⌘V" : "Strg+V"), el("br"), el("span", { class: "muted small" }, "Bilder, Dateien, Texte & Links speichern")),
    el("button", { type: "button", class: "btn small", onclick: (() => void saveCurrentPage()) as EventListener }, "Diese Seite speichern"),
  );

  moreButton.onclick = () => void load(false);

  app.replaceChildren(
    el(
      "header",
      { class: "top" },
      el("div", { class: "brand" }, el("img", { src: "icons/icon-32.png", alt: "" }), el("div", {}, el("strong", {}, "CREATIVE "), "HUB")),
      el("a", { class: "btn ghost small", href: SITE_URL, target: "_blank", rel: "noopener", title: "Hub im neuen Tab öffnen" }, "Hub öffnen ↗"),
    ),
    permissionBanner,
    dropBar,
    search,
    tabs,
    listNode,
    moreButton,
    el(
      "footer",
      {},
      el("span", { class: "muted small" }, `v${chrome.runtime.getManifest().version}`),
      el(
        "button",
        {
          type: "button",
          class: "link small",
          onclick: (async () => {
            await hub().auth.signOut();
            renderLogin();
          }) as EventListener,
        },
        "Abmelden",
      ),
    ),
  );
  void checkPermissions();
}

async function checkPermissions() {
  const granted = await chrome.permissions.contains({ origins: ["<all_urls>"] }).catch(() => true);
  permissionBanner.hidden = granted;
  if (granted) return;
  permissionBanner.replaceChildren(
    el("span", {}, "Damit Bilder und Seiten von anderen Webseiten gespeichert werden können, braucht die Erweiterung Zugriff."),
    el(
      "button",
      {
        type: "button",
        class: "btn small",
        onclick: (async () => {
          if (await chrome.permissions.request({ origins: ["<all_urls>"] })) permissionBanner.hidden = true;
        }) as EventListener,
      },
      "Zugriff erlauben",
    ),
  );
}

async function load(reset: boolean) {
  const request = ++state.request;
  state.loading = true;
  if (reset) {
    state.items = [];
    state.bookmarks = [];
    listNode.replaceChildren(el("li", { class: "empty" }, "Lädt …"));
  }
  moreButton.disabled = true;
  try {
    if (state.tab === "links") {
      const rows = await searchBookmarks(state.q, state.bookmarks.length);
      if (request !== state.request) return;
      state.bookmarks.push(...rows);
      state.hasMore = rows.length === PAGE_SIZE;
    } else {
      const rows = await searchItems(state.q, state.tab === "all" ? null : state.tab, state.items.length);
      const previews = await previewsFor(rows);
      if (request !== state.request) return;
      previews.forEach((value, key) => state.previews.set(key, value));
      state.items.push(...rows);
      state.hasMore = rows.length === PAGE_SIZE;
    }
    renderList();
  } catch (error) {
    if (request !== state.request) return;
    listNode.replaceChildren(el("li", { class: "empty error-text" }, `Fehler: ${error instanceof Error ? error.message : String(error)}`));
  } finally {
    if (request === state.request) {
      state.loading = false;
      moreButton.disabled = false;
      moreButton.hidden = !state.hasMore;
    }
  }
}

function renderList() {
  const rows = state.tab === "links" ? state.bookmarks.map(bookmarkRow) : state.items.map(itemRow);
  if (!rows.length) {
    rows.push(el("li", { class: "empty" }, state.q ? "Nichts gefunden." : "Noch keine Einträge."));
  }
  listNode.replaceChildren(...rows);
}

function copyTextFor(item: Item) {
  return item.prompt ?? item.body_md ?? item.external_url ?? entryUrl(item.slug);
}

function itemRow(item: Item) {
  const preview = state.previews.get(item.id);
  const text = copyTextFor(item);
  const copyButton = el("button", { type: "button", class: "btn small" }, item.prompt ? "Prompt kopieren" : "Link kopieren");
  copyButton.addEventListener("click", async () => {
    await copyText(text);
    flash(copyButton, "Kopiert ✓");
  });

  const actions = el("div", { class: "actions" }, copyButton);
  if (preview?.image) {
    const imageButton = el("button", { type: "button", class: "btn small" }, "Bild kopieren");
    imageButton.addEventListener("click", async () => {
      try {
        await copyImageToClipboard(preview.image as string);
        flash(imageButton, "Kopiert ✓");
      } catch (error) {
        toast(error instanceof Error ? error.message : "Bild konnte nicht kopiert werden.", undefined, true);
      }
    });
    actions.append(imageButton);
  }
  actions.append(el("a", { class: "btn small ghost", href: entryUrl(item.slug), target: "_blank", rel: "noopener" }, "Öffnen"));

  const thumb = preview?.thumb
    ? el("img", { src: preview.thumb, alt: "", loading: "lazy", draggable: "true", title: preview.image ? "Bild in eine andere Seite ziehen" : "" })
    : el("span", { class: "icon" }, ICONS[item.type] ?? "•");

  const row = el(
    "li",
    { class: "card", draggable: "true", title: "In ein Eingabefeld ziehen, um den Prompt einzufügen" },
    el("div", { class: "thumb" }, thumb),
    el(
      "div",
      { class: "body" },
      el("div", { class: "title" }, item.title),
      el("div", { class: "meta" }, `${TYPE_LABELS[item.type]?.singular ?? item.type}${item.model ? ` · ${item.model}` : ""}${item.is_public ? "" : " · privat"}`),
      item.prompt ? el("p", { class: "snippet" }, item.prompt) : null,
      actions,
    ),
  );
  row.addEventListener("dragstart", (event) => {
    internalDrag = true;
    // Bilder behalten das normale Ziehen des Browsers (Bild landet als Bild)
    if (event.target instanceof HTMLImageElement) return;
    event.dataTransfer?.setData("text/plain", text);
    if (event.dataTransfer) event.dataTransfer.effectAllowed = "copy";
  });
  row.addEventListener("dragend", () => (internalDrag = false));
  return row;
}

function bookmarkRow(bookmark: Bookmark) {
  const copyButton = el("button", { type: "button", class: "btn small" }, "Link kopieren");
  copyButton.addEventListener("click", async () => {
    await copyText(bookmark.url);
    flash(copyButton, "Kopiert ✓");
  });
  const row = el(
    "li",
    { class: "card link-card", draggable: "true" },
    el(
      "div",
      { class: "thumb small" },
      bookmark.favicon_url ? el("img", { src: bookmark.favicon_url, alt: "", loading: "lazy" }) : el("span", { class: "icon" }, "🔗"),
    ),
    el(
      "div",
      { class: "body" },
      el("div", { class: "title" }, bookmark.title),
      el("div", { class: "meta" }, domainOf(bookmark.url)),
      bookmark.description ? el("p", { class: "snippet" }, bookmark.description) : null,
      el("div", { class: "actions" }, copyButton, el("a", { class: "btn small ghost", href: bookmark.url, target: "_blank", rel: "noopener" }, "Öffnen")),
    ),
  );
  row.addEventListener("dragstart", (event) => {
    internalDrag = true;
    event.dataTransfer?.setData("text/uri-list", bookmark.url);
    event.dataTransfer?.setData("text/plain", bookmark.url);
  });
  row.addEventListener("dragend", () => (internalDrag = false));
  return row;
}

// ---------- Speichern ----------

type Draft = { files: File[]; text: string | null; url: string | null; meta: PageMeta | null; note?: string };

async function draftFromPayload(payload: TransferPayload): Promise<Draft | null> {
  if (isEmptyPayload(payload)) return null;
  const draft: Draft = { files: payload.files.slice(0, 20), text: payload.text, url: payload.url, meta: null };
  // Nur ein Link: Titel, Beschreibung und Bild der Seite gleich mitholen
  if (!draft.files.length && !payload.imageUrl && !draft.text && draft.url) {
    draft.meta = await fetchPageMeta(draft.url);
    return draft;
  }
  if (!draft.files.length && payload.imageUrl) {
    try {
      draft.files = [await fileFromUrl(payload.imageUrl)];
      if (draft.url === payload.imageUrl) draft.url = null;
    } catch {
      draft.note = "Das Bild ließ sich nicht laden – es wird als Link gespeichert.";
      draft.url = draft.url ?? payload.imageUrl;
    }
  }
  return draft;
}

async function saveCurrentPage() {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (!tab?.url || !/^https?:/.test(tab.url)) {
    toast("Diese Seite lässt sich nicht speichern.", undefined, true);
    return;
  }
  const meta = tab.id !== undefined ? await tabPageMeta(tab.id, tab.url) : null;
  openSheet({ files: [], text: null, url: tab.url, meta: meta ?? { title: tab.title ?? domainOf(tab.url), description: null, image: null, favicon: tab.favIconUrl ?? null } });
}

function previewFor(draft: Draft) {
  const box = el("div", { class: "sheet-preview" });
  for (const file of draft.files.slice(0, 6)) {
    if (file.type.startsWith("image/")) {
      const url = URL.createObjectURL(file);
      box.append(el("img", { src: url, alt: file.name }));
    } else {
      box.append(el("span", { class: "file" }, `${file.type.startsWith("video/") ? "🎬" : file.type.startsWith("audio/") ? "♫" : "📄"} ${file.name}`));
    }
  }
  if (!draft.files.length && draft.url) {
    box.append(
      el(
        "div",
        { class: "link-preview" },
        draft.meta?.image ? el("img", { src: draft.meta.image, alt: "" }) : null,
        el("span", {}, domainOf(draft.url)),
      ),
    );
  }
  return box;
}

function openSheet(draft: Draft) {
  document.querySelector(".sheet-backdrop")?.remove();
  const isLinkOnly = !draft.files.length && !draft.text && Boolean(draft.url);
  const defaultTitle =
    draft.meta?.title ??
    (draft.text ? titleFrom(draft.text, "Neuer Prompt") : draft.files.length === 1 ? draft.files[0].name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ") : "");

  const title = el("input", { type: "text", value: defaultTitle, placeholder: "Titel (optional)" });
  const prompt = el("textarea", { rows: 5, placeholder: "Prompt / Beschreibung (optional)" });
  prompt.value = draft.text ?? "";

  const destination = el("select", {});
  destination.append(
    el("option", { value: "links" }, "„Wissen & Links“ (Lesezeichen)"),
    el("option", { value: "library" }, "Bibliothek (Video, Song, Prompt)"),
  );
  destination.value = draft.url && isMediaLink(draft.url) ? "library" : "links";

  const collection = el("select", {}, el("option", { value: "" }, "Keine Sammlung"));
  for (const c of state.collections) collection.append(el("option", { value: c.id }, c.name));

  const model = el("input", { type: "text", placeholder: "Modell (optional, z. B. Midjourney)", list: "models" });
  const models = el("datalist", { id: "models" });
  for (const m of MODEL_SUGGESTIONS) models.append(el("option", { value: m }));
  const isPublic = el("input", { type: "checkbox" });

  const libraryFields = el(
    "div",
    { class: "fields" },
    !isLinkOnly || draft.text ? el("label", {}, "Prompt / Beschreibung", prompt) : null,
    state.collections.length ? el("label", {}, "Sammlung", collection) : null,
    el("label", {}, "Modell", model, models),
    el("label", { class: "check" }, isPublic, "Öffentlich zeigen (Startseite)"),
  );
  const syncFields = () => (libraryFields.hidden = isLinkOnly && destination.value === "links");
  destination.addEventListener("change", syncFields);
  syncFields();

  const status = el("p", { class: "muted small" });
  const save = el("button", { type: "submit", class: "btn primary" }, "Speichern");
  const close = () => backdrop.remove();

  const form = el(
    "form",
    {
      class: "sheet",
      onsubmit: (async (event: Event) => {
        event.preventDefault();
        save.disabled = true;
        const options = {
          title: title.value,
          prompt: prompt.value.trim() || undefined,
          model: model.value.trim() || undefined,
          collectionId: collection.value || null,
          isPublic: isPublic.checked,
          pageUrl: draft.files.length ? draft.url : null,
        };
        try {
          let result: SaveResult;
          if (draft.files.length) {
            for (const [index, file] of draft.files.entries()) {
              status.textContent = `Lade hoch ${index + 1}/${draft.files.length} …`;
              const suffix = draft.files.length > 1 && options.title.trim() ? ` (${index + 1})` : "";
              result = await saveFile(file, { ...options, title: options.title.trim() ? options.title.trim() + suffix : undefined });
            }
          } else if (isLinkOnly && destination.value === "links") {
            status.textContent = "Speichere …";
            result = await saveBookmark(draft.url as string, { ...draft.meta, title: options.title || draft.meta?.title });
          } else if (isLinkOnly) {
            status.textContent = "Speichere …";
            result = await saveMediaLink(draft.url as string, { ...options, thumb: draft.meta?.image });
          } else {
            status.textContent = "Speichere …";
            result = await savePrompt(prompt.value.trim() || (draft.text ?? ""), { ...options, pageUrl: draft.url });
          }
          close();
          const final = result!;
          toast(final.duplicate ? "Schon in „Wissen & Links“ gespeichert." : "Gespeichert ✓", { label: "Öffnen", url: final.url });
          if (!final.duplicate && (state.tab === "links") === (final.kind === "bookmark")) void load(true);
        } catch (error) {
          save.disabled = false;
          status.textContent = "";
          toast(error instanceof Error ? error.message : String(error), undefined, true);
        }
      }) as EventListener,
    },
    el("h2", {}, "Im Hub speichern"),
    draft.note ? el("p", { class: "note" }, draft.note) : null,
    previewFor(draft),
    el("label", {}, "Titel", title),
    isLinkOnly ? el("label", {}, "Speichern in", destination) : null,
    libraryFields,
    status,
    el("div", { class: "row" }, el("button", { type: "button", class: "btn ghost", onclick: (() => close()) as EventListener }, "Abbrechen"), save),
  );
  const backdrop = el("div", { class: "sheet-backdrop" }, form);
  backdrop.addEventListener("mousedown", (event) => event.target === backdrop && close());
  document.body.append(backdrop);
  title.focus();
  title.select();
}

async function handlePayload(payload: TransferPayload) {
  if (!document.querySelector(".list")) return; // nicht angemeldet
  dropBar.classList.add("busy");
  const draft = await draftFromPayload(payload);
  dropBar.classList.remove("busy");
  if (draft) openSheet(draft);
}

// ---------- Drag & Drop / Einfügen ----------

let depth = 0;
document.addEventListener("dragenter", (event) => {
  if (internalDrag || !dragHasContent(event.dataTransfer)) return;
  depth += 1;
  document.body.classList.add("dragging");
});
document.addEventListener("dragleave", () => {
  depth = Math.max(0, depth - 1);
  if (!depth) document.body.classList.remove("dragging");
});
document.addEventListener("dragover", (event) => {
  if (internalDrag || !dragHasContent(event.dataTransfer)) return;
  event.preventDefault();
});
document.addEventListener("drop", (event) => {
  depth = 0;
  document.body.classList.remove("dragging");
  if (internalDrag || document.querySelector(".sheet-backdrop")) return;
  event.preventDefault();
  void handlePayload(readTransfer(event.dataTransfer));
});
document.addEventListener("paste", (event) => {
  const target = event.target as HTMLElement | null;
  if (target && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))) return;
  if (document.querySelector(".sheet-backdrop")) return;
  const payload = readTransfer(event.clipboardData);
  if (isEmptyPayload(payload)) return;
  event.preventDefault();
  void handlePayload(payload);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") document.querySelector(".sheet-backdrop")?.remove();
});

// ---------- Start ----------

async function start() {
  app.replaceChildren(el("p", { class: "muted center" }, "Lädt …"));
  const user = await currentUser();
  if (!user) return renderLogin();
  if (!(await checkAdmin())) {
    await hub().auth.signOut();
    return renderLogin("Dieses Konto hat keinen Zugriff auf den Hub.");
  }
  renderMain();
  void listCollections().then((rows) => (state.collections = rows));
  void load(true);
}

void start();
