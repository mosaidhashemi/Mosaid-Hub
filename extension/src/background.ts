/**
 * Hintergrund der Erweiterung: Rechtsklick-Menü „Im Creative Hub speichern“ und Öffnen der Seitenleiste.
 * Chrome/Edge/Brave/Arc nutzen die Seitenleiste (side_panel), Firefox die Sidebar (sidebar_action).
 */
import {
  currentUser,
  fileFromUrl,
  fetchPageMeta,
  hub,
  isMediaLink,
  saveBookmark,
  saveFile,
  saveMediaLink,
  savePrompt,
  SITE_URL,
  tabPageMeta,
  type SaveResult,
} from "./hub";

type FirefoxSidebar = { sidebarAction?: { open: () => Promise<void>; toggle: () => Promise<void> } };
const firefox = (globalThis as unknown as { browser?: FirefoxSidebar }).browser;

// Client mit gemeinsamer Sitzung, ohne Dauer-Erneuerung (der Hintergrund schläft oft ein)
hub(false);

// Symbol in der Leiste öffnet die Seitenleiste
if (chrome.sidePanel?.setPanelBehavior) {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
} else if (firefox?.sidebarAction) {
  chrome.action.onClicked.addListener(() => {
    firefox.sidebarAction?.toggle();
  });
}

const VIDEO_PATTERNS = ["*://*.youtube.com/*", "*://youtu.be/*", "*://*.vimeo.com/*", "*://vimeo.com/*"];

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: "save-image", title: "Bild im Creative Hub speichern", contexts: ["image"] });
    chrome.contextMenus.create({ id: "save-selection", title: "Text als Prompt im Hub speichern", contexts: ["selection"] });
    chrome.contextMenus.create({ id: "save-video-link", title: "Video im Hub speichern", contexts: ["link"], targetUrlPatterns: VIDEO_PATTERNS });
    chrome.contextMenus.create({ id: "save-link", title: "Link in „Wissen & Links“ speichern", contexts: ["link"] });
    chrome.contextMenus.create({ id: "save-video-page", title: "Dieses Video im Hub speichern", contexts: ["page"], documentUrlPatterns: VIDEO_PATTERNS });
    chrome.contextMenus.create({ id: "save-page", title: "Seite in „Wissen & Links“ speichern", contexts: ["page"] });
    chrome.contextMenus.create({ id: "open-panel", title: "Creative Hub öffnen", contexts: ["page", "selection", "image", "link"] });
  });
});

// Klick auf die Mitteilung öffnet den gespeicherten Eintrag
const openOnClick = new Map<string, string>();

function notify(title: string, message: string, url?: string) {
  const id = `hub-${Date.now()}`;
  if (url) openOnClick.set(id, url);
  chrome.notifications.create(id, {
    type: "basic",
    iconUrl: chrome.runtime.getURL("icons/icon-128.png"),
    title,
    message,
  });
}

chrome.notifications.onClicked.addListener((id) => {
  const url = openOnClick.get(id);
  if (url) chrome.tabs.create({ url });
  chrome.notifications.clear(id);
});

function openPanel(tab?: chrome.tabs.Tab) {
  // Muss direkt im Klick passieren (Nutzeraktion), daher ohne vorheriges await
  if (chrome.sidePanel?.open && tab?.windowId !== undefined) {
    chrome.sidePanel.open({ windowId: tab.windowId }).catch(() => {});
  } else {
    firefox?.sidebarAction?.open().catch(() => {});
  }
}

function done(result: SaveResult) {
  if (result.duplicate) {
    notify("Schon gespeichert", `„${result.title}“ ist bereits in „Wissen & Links“.`, result.url);
  } else {
    const where = result.kind === "bookmark" ? "in „Wissen & Links“" : "in deiner Bibliothek";
    notify("Gespeichert ✓", `„${result.title}“ liegt jetzt ${where}. Klicken zum Öffnen.`, result.url);
  }
}

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "open-panel") {
    openPanel(tab);
    return;
  }
  void (async () => {
    if (!(await currentUser())) {
      notify("Bitte anmelden", "Öffne den Creative Hub über das Symbol in der Leiste und melde dich an.");
      return;
    }
    const pageUrl = info.pageUrl ?? tab?.url ?? null;
    try {
      switch (info.menuItemId) {
        case "save-image": {
          if (!info.srcUrl) return;
          const file = await fileFromUrl(info.srcUrl, (tab?.title ?? "bild").slice(0, 60));
          done(await saveFile(file, { title: tab?.title ? `Bild – ${tab.title}`.slice(0, 120) : undefined, pageUrl }));
          break;
        }
        case "save-selection": {
          if (!info.selectionText?.trim()) return;
          done(await savePrompt(info.selectionText.trim(), { pageUrl }));
          break;
        }
        case "save-link": {
          if (!info.linkUrl) return;
          done(await saveBookmark(info.linkUrl, await fetchPageMeta(info.linkUrl)));
          break;
        }
        case "save-video-link": {
          if (!info.linkUrl) return;
          const meta = await fetchPageMeta(info.linkUrl);
          done(await saveMediaLink(info.linkUrl, { title: meta.title, thumb: meta.image }));
          break;
        }
        case "save-video-page":
        case "save-page": {
          if (!pageUrl || !/^https?:/.test(pageUrl)) {
            notify("Nicht möglich", "Diese Seite lässt sich nicht speichern.");
            return;
          }
          const meta = tab?.id !== undefined ? await tabPageMeta(tab.id, pageUrl) : await fetchPageMeta(pageUrl);
          if (info.menuItemId === "save-video-page" && isMediaLink(pageUrl)) {
            done(await saveMediaLink(pageUrl, { title: meta.title, thumb: meta.image }));
          } else {
            done(await saveBookmark(pageUrl, meta));
          }
          break;
        }
      }
    } catch (error) {
      notify("Speichern fehlgeschlagen", error instanceof Error ? error.message : String(error));
    }
  })();
});

// Erste Installation: kurze Begrüßung mit Hinweis auf den Login
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === "install") {
    notify("Creative Hub ist installiert", "Klicke auf das Hub-Symbol in der Leiste und melde dich an.", SITE_URL);
  }
});
