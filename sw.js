/* ============================================================
   Maths, Shortlisted — offline service worker
   Public site: deck (index.html) + talk.html + assets.
   Caches the pages on first visit so they open with no internet.
   ============================================================ */
const CACHE = "maths-deck-offline-v3";
const ASSETS = [
  "./",
  "./index.html",
  "./talk.html",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);

    // Pages: try the network first, fall back to the cached copy when offline.
    if (req.mode === "navigate") {
      try {
        const fresh = await fetch(req);
        if (fresh && fresh.ok) cache.put(req, fresh.clone());
        return fresh;
      } catch (err) {
        const cached = await cache.match(req, { ignoreSearch: true });
        if (cached) return cached;
        if (url.pathname.endsWith("/talk.html")) {
          const talk = await cache.match("./talk.html");
          if (talk) return talk;
        }
        const home = await cache.match("./index.html") || await cache.match("./");
        if (home) return home;
        return Response.error();
      }
    }

    // Static assets: cache first, then network.
    const cached = await cache.match(req, { ignoreSearch: true });
    if (cached) return cached;
    try {
      const fresh = await fetch(req);
      if (fresh && fresh.ok) cache.put(req, fresh.clone());
      return fresh;
    } catch (err) {
      return Response.error();
    }
  })());
});
