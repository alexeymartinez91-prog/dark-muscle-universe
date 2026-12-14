/* DARK MUSCLE UNIVERSE · offline application shell */
const CACHE_NAME = "dark-muscle-shell-v10";
const APP_SHELL = [
  "./",
  "./index.html",
  "./styles.css?v=12",
  "./supabase-client.js?v=8",
  "./app.js?v=13",
  "./training.js?v=7",
  "./progression.js?v=1",
  "./routine-builder.js?v=3",
  "./exercise-library.js?v=6",
  "./analytics.js?v=1",
  "./coach.js?v=2",
  "./intelligent-system.js?v=1",
  "./adaptive-engine.js?v=3",
  "./diagnostics.js?v=2",
  "./backup.js?v=2",
  "./manifest.webmanifest",
  "./dm-icon.svg"
];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(APP_SHELL);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith("dark-muscle-shell-") && key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  // Never cache authenticated Supabase data, auth responses, or database requests.
  if (url.hostname.endsWith(".supabase.co")) return;

  // Cache-first for the app shell and same-origin static files.
  if (url.origin === self.location.origin) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response.ok) cache.put(request, response.clone());
        return response;
      } catch (error) {
        if (request.mode === "navigate") {
          return (await cache.match("./index.html")) || Response.error();
        }
        throw error;
      }
    })());
    return;
  }

  // Keep static vendor libraries and fonts available after a successful online visit.
  const isStaticDependency =
    url.hostname === "cdn.jsdelivr.net" ||
    url.hostname === "fonts.googleapis.com" ||
    url.hostname === "fonts.gstatic.com";
  if (isStaticDependency) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response.ok || response.type === "opaque") cache.put(request, response.clone());
        return response;
      } catch (error) {
        return cached || Response.error();
      }
    })());
  }
});
