// The offline copy of the game. tools/pwa/plugin.mjs fills in the two placeholders below
// at build time and writes the result next to the built page as sw.js; the page installs
// it from there (src/components/device.tsx, registerOffline).
//
// Installing fetches every file of the build and stores it, all or nothing. From then on a
// request for any of those files is answered from the store, so the page opens with no
// network at all. A new build carries a new VERSION: the browser notices that sw.js has
// changed, stores the new files and drops the old ones. The page that is open at that
// moment keeps running; the next launch shows the new build.
const VERSION = "4c5a4dee936e";
const FILES = ["apple-touch-icon.png","game.bin","icon-192.png","icon-512.png","./","manifest.webmanifest"];

const CACHE = `neonhex-${VERSION}`;
/** The folder this worker sits in, and the page it serves from it. */
const HOME = new URL('./', self.location).pathname;
const isPage = (url) => url.pathname === HOME || url.pathname === `${HOME}index.html`;

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      for (const file of FILES) {
        const res = await fetch(new Request(file, { cache: 'reload' }));
        if (!res.ok) throw new Error(`${file}: ${res.status}`);
        // a response that arrived through a redirect may not answer a page load: store a plain copy
        await cache.put(file, res.redirected ? new Response(await res.blob(), { status: 200, headers: res.headers }) : res);
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith('neonhex-') && key !== CACHE) await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  // the page is one stored file whatever its query string says (?static, ?debug)
  const key = req.mode === 'navigate' ? (isPage(url) ? './' : null) : req;
  if (!key) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      return (await cache.match(key, { ignoreVary: true })) ?? fetch(req);
    })(),
  );
});
