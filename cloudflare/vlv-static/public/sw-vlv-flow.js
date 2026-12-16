/* ViaLongeVita Flow service worker — install shell only. Network-first; never cache /_next or /api. */
const CACHE_NAME = "vlv-flow-v2";
const OFFLINE_URLS = ["/assets/vialongevita/icon-192.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(OFFLINE_URLS))
      .catch(() => undefined)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("vlv-flow-") && k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/_next/") || url.pathname.startsWith("/api/")) return;
  if (req.mode !== "navigate") return;
  event.respondWith(
    fetch(req).catch(
      () =>
        new Response(
          '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ViaLongeVita</title><body style="font:18px/1.5 Georgia,serif;background:#f6f1e7;color:#1c140c;padding:2rem"><h1>ViaLongeVita</h1><p>Stránku teď nejde otevřít. Obnovte ji. / This page did not load. Refresh it.</p></body>',
          { status: 503, headers: { "content-type": "text/html; charset=utf-8" } }
        )
    )
  );
});
