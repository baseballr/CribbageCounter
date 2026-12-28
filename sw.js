const APP = "app-v2", LIB = "lib-v1";
const FILES = ["./", "index.html", "cribbage.js", "camera.js", "live.js", "practice.js", "offline.js",
  "manifest.webmanifest", "icon-192.png", "icon-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(APP).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET") return;

  if (url.origin === location.origin) {
    // App files: newest when online, saved copy when offline or very slow.
    e.respondWith((async () => {
      const cache = await caches.open(APP);
      try {
        const res = await fetch(req.url, { cache: "no-cache", signal: AbortSignal.timeout(4000) });
        if (res.ok) await cache.put(req, res.clone());
        return res;
      } catch (err) {
        const hit = await cache.match(req, { ignoreSearch: true });
        if (hit) return hit;
        throw err;
      }
    })());
  } else if (url.hostname === "cdn.jsdelivr.net") {
    // Versioned library files never change, so the saved copy wins.
    e.respondWith((async () => {
      const cache = await caches.open(LIB);
      const hit = await cache.match(req.url);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) await cache.put(req.url, res.clone());
      return res;
    })());
  }
  // The card model is saved by camera.js itself.
});
