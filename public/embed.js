/*!
 * Mosaid Hub – Einbettung
 * <script src="https://DEINE-ADRESSE/embed.js" data-type="image" data-tag="marketing" data-limit="12"></script>
 * Optionale Attribute: data-type (prompt|image|video|music|data), data-tag, data-collection, data-q, data-limit,
 * data-featured="1", data-theme (auto|dark|light – Standard: auto = folgt dem Gerät des Besuchers),
 * data-target (CSS-Selektor eines Containers statt direkt nach dem Script)
 */
(function () {
  var script = document.currentScript;
  if (!script) return;

  var origin = new URL(script.src).origin;
  var ds = script.dataset;
  var id = "mh-" + Math.random().toString(36).slice(2, 10);

  var params = new URLSearchParams();
  ["type", "tag", "collection", "q", "limit", "featured", "theme"].forEach(function (key) {
    if (ds[key]) params.set(key, ds[key]);
  });
  params.set("id", id);

  var iframe = document.createElement("iframe");
  iframe.src = origin + "/embed?" + params.toString();
  iframe.title = ds.title || "Mosaid Hub";
  iframe.loading = "lazy";
  iframe.style.width = "100%";
  iframe.style.border = "0";
  iframe.style.display = "block";
  iframe.style.minHeight = "200px";
  iframe.style.colorScheme = "normal";
  iframe.setAttribute("scrolling", "no");
  // Erlaubt Musik/Videos nach einem Klick im iframe
  iframe.setAttribute("allow", "autoplay; encrypted-media; fullscreen; picture-in-picture");

  window.addEventListener("message", function (event) {
    if (event.origin !== origin) return;
    var data = event.data;
    if (data && data.type === "mosaid-hub:height" && data.id === id) {
      iframe.style.height = Math.ceil(data.height) + "px";
    }
  });

  var target = ds.target ? document.querySelector(ds.target) : null;
  if (target) {
    target.appendChild(iframe);
  } else {
    script.parentNode.insertBefore(iframe, script.nextSibling);
  }
})();
