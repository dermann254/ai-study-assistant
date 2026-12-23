/* Service worker: keeps the /library page and its files on the device so the
 * page can be reloaded while the network is off. */

const VERSION = "v1";
const PAGE_CACHE = `library-pages-${VERSION}`;
const ASSET_CACHE = `library-assets-${VERSION}`;
const API_CACHE = `library-api-${VERSION}`;
const KEEP_CACHES = new Set([PAGE_CACHE, ASSET_CACHE, API_CACHE]);

const PRECACHE_PAGES = ["/library"];
const PRECACHE_ASSETS = ["/pdf.worker.min.mjs", "/manifest.json"];

/** True for files that do not change often (hashed build files, images, fonts, PDF.js data). */
function isAsset(url) {
  if (url.pathname.startsWith("/api/")) return false;
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname === "/_next/image" ||
    url.pathname.startsWith("/study-covers/") ||
    url.pathname.startsWith("/study-images/") ||
    url.pathname.startsWith("/pdf-wasm/") ||
    url.pathname.startsWith("/pdf-cmaps/") ||
    url.pathname.startsWith("/pdf-standard_fonts/") ||
    url.pathname.startsWith("/pdf-icc/") ||
    url.pathname === "/pdf.worker.min.mjs" ||
    url.pathname === "/manifest.json" ||
    url.pathname === "/favicon.ico"
  ) {
    return true;
  }
  return /\.(?:js|mjs|css|woff2?|ttf|otf|png|jpe?g|svg|webp|ico|json)$/.test(url.pathname);
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const pageCache = await caches.open(PAGE_CACHE);
      await Promise.all(
        PRECACHE_PAGES.map(async (path) => {
          try {
            const res = await fetch(path, { cache: "no-store" });
            if (res.ok) await pageCache.put(path, res);
          } catch {
            // Ignore: the page is cached on the next online visit.
          }
        }),
      );
      const assetCache = await caches.open(ASSET_CACHE);
      await Promise.all(
        PRECACHE_ASSETS.map(async (path) => {
          try {
            const res = await fetch(path);
            if (res.ok) await assetCache.put(path, res);
          } catch {
            // Ignore.
          }
        }),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => !KEEP_CACHES.has(key)).map((key) => caches.delete(key)));
      await self.clients.claim();
    })(),
  );
});

/** Cached library list for another URL of the same language (for example a search). */
async function matchLibraryList(cache, request, url) {
  const exact = await cache.match(request);
  if (exact) return exact;
  const lang = url.searchParams.get("language");
  if (!lang) return null;
  const keys = await cache.keys();
  for (const key of keys) {
    const keyUrl = new URL(key.url);
    if (keyUrl.pathname === "/api/library" && keyUrl.searchParams.get("language") === lang) {
      const cached = await cache.match(key);
      if (cached) return cached;
    }
  }
  return null;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // 1. Page loads: use the network, fall back to the saved page when offline.
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        const cache = await caches.open(PAGE_CACHE);
        const cacheKey = url.pathname === "/library" ? "/library" : request;
        try {
          const res = await fetch(request);
          if (res && res.ok) await cache.put(cacheKey, res.clone()).catch(() => {});
          return res;
        } catch {
          if (url.pathname === "/library") {
            const saved = await cache.match("/library");
            if (saved) return saved;
          }
          const saved = await cache.match(request, { ignoreSearch: true });
          if (saved) return saved;
          return new Response(
            "<!doctype html><meta charset=\"utf-8\"><title>Offline</title><body style=\"font-family:sans-serif;padding:2rem\"><h1>You are offline</h1><p>This page is not saved on this device. Open Library while online first.</p></body>",
            { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } },
          );
        }
      })(),
    );
    return;
  }

  // 2. Library data: use the network, fall back to the saved list when offline.
  if (url.pathname === "/api/library") {
    event.respondWith(
      (async () => {
        const cache = await caches.open(API_CACHE);
        try {
          const res = await fetch(request);
          if (res && res.ok) await cache.put(request, res.clone()).catch(() => {});
          return res;
        } catch {
          const saved = await matchLibraryList(cache, request, url);
          if (saved) return saved;
          return new Response(JSON.stringify({ error: { code: "offline", message: "You are offline." } }), {
            status: 503,
            headers: { "Content-Type": "application/json" },
          });
        }
      })(),
    );
    return;
  }

  // 3. Static files: use the saved copy first, then the network.
  if (isAsset(url)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(ASSET_CACHE);
        const saved = await cache.match(request);
        if (saved) return saved;
        try {
          const res = await fetch(request);
          if (res && res.ok) await cache.put(request, res.clone()).catch(() => {});
          return res;
        } catch {
          return Response.error();
        }
      })(),
    );
  }
});

/** The page sends the files it has loaded so the worker can save them. */
self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || data.type !== "CACHE_PAGE_FILES" || !Array.isArray(data.urls)) return;
  event.waitUntil(
    (async () => {
      const pageCache = await caches.open(PAGE_CACHE);
      const assetCache = await caches.open(ASSET_CACHE);
      const apiCache = await caches.open(API_CACHE);
      await Promise.all(
        data.urls.map(async (raw) => {
          let url;
          try {
            url = new URL(raw, self.location.origin);
          } catch {
            return;
          }
          if (url.origin !== self.location.origin) return;
          try {
            if (url.pathname === "/library") {
              const res = await fetch(url.href, { cache: "no-store" });
              if (res.ok) await pageCache.put("/library", res.clone());
            } else if (url.pathname === "/api/library") {
              const res = await fetch(url.href);
              if (res.ok) await apiCache.put(url.href, res.clone());
            } else if (isAsset(url)) {
              const res = await fetch(url.href);
              if (res.ok) await assetCache.put(url.href, res.clone());
            }
          } catch {
            // Ignore single files that cannot be fetched.
          }
        }),
      );
    })(),
  );
});
