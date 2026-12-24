const CACHE_NAME = "my-houseli-v1";
const ASSETS_TO_CACHE = [
    "./",
    "./index.html",
    "./manifest.json",
    "./house.jpg",
    "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css",
    "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"
  ];

self.addEventListener("install", (event) => {
    event.waitUntil(
          caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS_TO_CACHE))
        );
    self.skipWaiting();
});

self.addEventListener("activate", (event) => {
    event.waitUntil(
          caches.keys().then((keys) =>
                  Promise.all(
                            keys
                              .filter((key) => key !== CACHE_NAME)
                              .map((key) => caches.delete(key))
                          )
                                 )
        );
    self.clients.claim();
});

self.addEventListener("fetch", (event) => {
    const req = event.request;
    if (req.method !== "GET") return;

    const url = new URL(req.url);

    // Ne jamais intercepter Firebase / Auth / Firestore ni tuiles externes lourdes
    if (
          url.hostname.includes("firebase") ||
          url.hostname.includes("googleapis.com") ||
          url.hostname.includes("gstatic.com") ||
          url.hostname.includes("arcgisonline.com")
        ) {
          return;
    }

    // Navigation HTML : rseau d'abord, repli sur le cache
    if (req.mode === "navigate") {
          event.respondWith(
                  fetch(req)
                    .then((res) => {
                                const copy = res.clone();
                                caches.open(CACHE_NAME).then((cache) => cache.put("./index.html", copy));
                                return res;
                    })
                    .catch(() => caches.match("./index.html"))
                );
          return;
    }

    // Ressources statiques : cache d'abord, puis rseau
    event.respondWith(
          caches.match(req).then((cached) => {
                  if (cached) return cached;
                  return fetch(req).then((res) => {
                            if (res && res.status === 200 && res.type !== "opaque") {
                                        const copy = res.clone();
                                        caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
                            }
                            return res;
                  });
          })
        );
});
