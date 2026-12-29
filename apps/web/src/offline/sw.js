/* Service worker. The build fills in MANIFEST with { version, assets: [{ url, bytes }] }. */
const MANIFEST = self.__MANIFEST__;
const PREFIX = 'vsel-';
const CACHE = PREFIX + MANIFEST.version;
const LIST = '/__manifest';

const isHashed = (url) => url.startsWith('/assets/');

async function store(cache, url) {
  if (await cache.match(url)) return; // An interrupted download carries on where it stopped.
  if (isHashed(url)) {
    const old = await caches.match(url); // Unchanged since the last version: don't use mobile data again.
    if (old) return cache.put(url, old);
  }
  const response = await fetch(url, { cache: isHashed(url) ? 'default' : 'no-cache' });
  if (!response.ok || response.redirected) throw new Error(`Could not cache ${url}`);
  if (url === '/') {
    // A new version may go live mid-download. Never pair its page with this version's files.
    const known = new Set(MANIFEST.assets.map((a) => a.url));
    const wanted = (await response.clone().text()).match(/\/assets\/[\w.-]+/g) ?? [];
    if (!wanted.every((u) => known.has(u))) throw new Error('Page belongs to another version');
  }
  await cache.put(url, response);
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.put(LIST, new Response(JSON.stringify(MANIFEST)));
      const queue = MANIFEST.assets.map((a) => a.url);
      const worker = async () => {
        for (let url = queue.shift(); url; url = queue.shift()) await store(cache, url);
      };
      await Promise.all([worker(), worker(), worker(), worker()]);
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith(PREFIX) && name !== CACHE) await caches.delete(name);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (event) => {
  // The page asks for this only from the dashboard. Another open tab may be mid-lab, so wait for it.
  if (event.data !== 'APPLY_UPDATE') return;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((tabs) => {
      if (tabs.length <= 1) return self.skipWaiting();
    }),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  if (request.mode === 'navigate' && /^\/(demos|admin)(\/|$)/.test(url.pathname)) {
    // Instructor pages aren't in the saved copy, so always start them from the live version.
    event.respondWith(fetch(request).catch(() => caches.open(CACHE).then((cache) => cache.match('/')).then((hit) => hit ?? Response.error())));
    return;
  }
  const key = request.mode === 'navigate' ? '/' : url.pathname;
  event.respondWith(
    caches
      .open(CACHE)
      .then((cache) => cache.match(key))
      .then((hit) => hit ?? fetch(request)),
  );
});
