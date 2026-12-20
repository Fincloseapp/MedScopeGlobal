const CACHE = "vlv-growth-cockpit-v1";
const SHELL = [
  "/growth-cockpit",
  "/growth-cockpit/manifest.webmanifest",
  "/growth-cockpit/icon-192.png",
  "/growth-cockpit/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  event.respondWith(
    fetch(req)
      .then((res) => res)
      .catch(() => caches.match(req).then((hit) => hit || caches.match("/growth-cockpit")))
  );
});
