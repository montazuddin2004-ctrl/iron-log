// Iron Log offline cache. Bump VERSION when the app files change.
const VERSION = "iron-log-v3";
const ASSETS = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png"];

self.addEventListener("install", (e) => {
  // cache: "reload" skips the browser's HTTP cache so a new version never stores old files.
  e.waitUntil(
    caches.open(VERSION)
      .then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Serve from cache first (instant, works with no signal), refresh the cache in the background.
function staleWhileRevalidate(event, cacheKey, sameOrigin) {
  const key = cacheKey || event.request;
  const fresh = sameOrigin ? fetch(event.request.url, { cache: "no-cache" }) : fetch(event.request);
  return caches.open(VERSION).then((cache) =>
    cache.match(key).then((cached) => {
      const network = fresh
        .then((res) => {
          if (res && (res.ok || res.type === "opaque")) cache.put(key, res.clone());
          return res;
        })
        .catch(() => cached);
      if (cached) {
        event.waitUntil(network.catch(() => {}));
        return cached;
      }
      return network;
    })
  );
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    if (req.mode === "navigate") {
      event.respondWith(staleWhileRevalidate(event, "./index.html", true));
    } else {
      event.respondWith(staleWhileRevalidate(event, null, true));
    }
    return;
  }
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    event.respondWith(staleWhileRevalidate(event, null, false));
  }
});
