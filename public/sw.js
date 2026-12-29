// The two placeholders are replaced at build time (see vite.config.ts).
const BUILD_ID = "__BUILD_ID__";
const BUILD_ASSETS = "__BUILD_ASSETS__";
const CACHE_NAME = `itinerary-mate-${BUILD_ID}`;
const CORE_ASSETS = ["/", "/manifest.webmanifest", "/icon.svg", ...(Array.isArray(BUILD_ASSETS) ? BUILD_ASSETS : [])];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  // Map tiles, photos and search go straight to the network.
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  // Hashed build files never change, so the cache can answer first.
  if (url.pathname.startsWith("/assets/")) {
    event.respondWith(caches.match(request, { ignoreVary: true }).then((hit) => hit || fetch(request)));
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok && !response.redirected) {
          const copy = response.clone();
          event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)));
        }
        return response;
      })
      .catch(async () => {
        const navigating = request.mode === "navigate";
        const cached = await caches.match(request, { ignoreVary: true, ignoreSearch: navigating });
        if (cached) return cached;
        return (navigating && (await caches.match("/"))) || Response.error();
      }),
  );
});
