/** Gemeinsame Helfer für Drag & Drop und Einfügen (Hub und Browser-Erweiterung). */

export type TransferPayload = {
  files: File[];
  /** Erster Link (z. B. aus einem anderen Tab gezogen) */
  url: string | null;
  /** Bildadresse, wenn ein Bild aus einer Webseite gezogen wurde */
  imageUrl: string | null;
  /** Reiner Text (kein Link) */
  text: string | null;
};

const URL_RE = /^https?:\/\/\S+$/i;
const IMAGE_EXT = /\.(png|jpe?g|gif|webp|avif|svg)(\?|#|$)/i;

export function isHttpUrl(value: string | null | undefined): value is string {
  return Boolean(value && URL_RE.test(value.trim()));
}

/** Liest Dateien, Links, Bildadressen und Text aus einem Drag- oder Einfüge-Ereignis. */
export function readTransfer(data: DataTransfer | null): TransferPayload {
  const payload: TransferPayload = { files: [], url: null, imageUrl: null, text: null };
  if (!data) return payload;
  payload.files = Array.from(data.files ?? []);

  const uriList = data.getData("text/uri-list");
  const firstUri = uriList
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line && !line.startsWith("#"));
  const plain = data.getData("text/plain").trim();
  const html = data.getData("text/html");

  const imgSrc = html.match(/<img[^>]+src=["']([^"']+)["']/i)?.[1]?.replace(/&amp;/g, "&") ?? null;
  if (isHttpUrl(imgSrc)) payload.imageUrl = imgSrc;
  else if (isHttpUrl(firstUri) && IMAGE_EXT.test(firstUri)) payload.imageUrl = firstUri;

  if (isHttpUrl(firstUri)) payload.url = firstUri;
  else if (isHttpUrl(plain)) payload.url = plain;

  if (plain && !isHttpUrl(plain)) payload.text = plain;
  return payload;
}

export function isEmptyPayload(payload: TransferPayload) {
  return !payload.files.length && !payload.url && !payload.imageUrl && !payload.text;
}

/** Enthält ein Drag-Vorgang etwas Speicherbares (Dateien, Links, Text)? */
export function dragHasContent(data: DataTransfer | null) {
  if (!data) return false;
  const types = Array.from(data.types ?? []);
  return types.includes("Files") || types.includes("text/uri-list") || types.includes("text/plain");
}

/** Wandelt ein Bild in PNG um – die Zwischenablage nimmt überall zuverlässig nur PNG an. */
async function toPng(blob: Blob): Promise<Blob> {
  if (blob.type === "image/png") return blob;
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((png) => (png ? resolve(png) : reject(new Error("Bild konnte nicht umgewandelt werden."))), "image/png"),
  );
}

/** Kopiert ein Bild (per Adresse) in die Zwischenablage – danach mit Strg/⌘+V in ChatGPT, Midjourney & Co. einfügen. */
export async function copyImageToClipboard(url: string) {
  if (typeof ClipboardItem === "undefined" || !navigator.clipboard?.write) {
    throw new Error("Dieser Browser kann keine Bilder kopieren.");
  }
  // Safari verlangt, dass ClipboardItem sofort (im Klick) entsteht – daher mit Promise
  const png = fetch(url, { credentials: "include" })
    .then((response) => {
      if (!response.ok) throw new Error(`Bild nicht ladbar (${response.status}).`);
      return response.blob();
    })
    .then(toPng);
  await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
}

/** Text in die Zwischenablage (mit Rückfall für ältere Browser). */
export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    document.body.appendChild(area);
    area.select();
    document.execCommand("copy");
    area.remove();
  }
}

/** Erster sinnvoller Titel aus Text (max. 8 Wörter). */
export function titleFromText(text: string, fallback = "Neuer Eintrag") {
  const words = text.replace(/\s+/g, " ").trim().split(" ").slice(0, 8).join(" ");
  return (words.length > 70 ? `${words.slice(0, 70)}…` : words) || fallback;
}
