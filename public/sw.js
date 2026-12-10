/* Creative Hub – Service Worker
 * Einzige Aufgabe: „Teilen → Creative Hub“ auf Android mit Dateien annehmen.
 * Alle anderen Anfragen gehen unverändert ans Netz (kein Offline-Cache, keine veralteten Seiten).
 */
const SHARE_CACHE = "hub-share";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "POST" || url.origin !== self.location.origin || url.pathname !== "/teilen/empfang") return;

  event.respondWith(
    (async () => {
      try {
        const form = await event.request.formData();
        const cache = await caches.open(SHARE_CACHE);
        for (const key of await cache.keys()) await cache.delete(key);

        const meta = {
          title: String(form.get("title") || ""),
          text: String(form.get("text") || ""),
          url: String(form.get("url") || ""),
          files: [],
        };
        const files = form.getAll("media").filter((file) => file && typeof file === "object" && file.size > 0);
        for (const [index, file] of files.slice(0, 20).entries()) {
          const key = `/teilen/datei/${index}`;
          await cache.put(
            key,
            new Response(file, {
              headers: {
                "Content-Type": file.type || "application/octet-stream",
                "X-File-Name": encodeURIComponent(file.name || `datei-${index + 1}`),
              },
            }),
          );
          meta.files.push(key);
        }
        await cache.put("/teilen/meta", new Response(JSON.stringify(meta), { headers: { "Content-Type": "application/json" } }));
        return Response.redirect("/teilen?geteilt=1", 303);
      } catch {
        return Response.redirect("/teilen?fehler=1", 303);
      }
    })(),
  );
});
