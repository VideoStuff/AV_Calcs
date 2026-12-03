// Offline cache: always try the network first (so updates and new icons show up straight away),
// fall back to the cache when offline or the connection is slow.
const CACHE = 'avcalcs-3.23'; // keep in step with the version in index.html
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'favicon-32.png', 'favicon.ico', 'icon-180.png', 'icon-192.png', 'logo-44.png', 'icon-512.png', 'icon-maskable-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => Promise.all(SHELL.map(u => fetch(new Request(u, { cache: 'reload' })).then(r => r.ok && c.put(u, r)))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  // Only remove our own older copies ('avcalcs-…'): other tools on the same web address (for example bohtools.com)
  // keep their offline copies in the same browser storage, and they aren't ours to erase.
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('avcalcs-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// The only other websites whose files are kept for offline use: the fonts. Everything else from other websites (above
// all the BOHtools account on bohtools.com: sign-in, the account record, saved shows) is left completely alone, so it
// always comes fresh from the network and its long-running connections aren't cut off.
const OFFLINE_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  if (!sameOrigin && !OFFLINE_HOSTS.includes(url.hostname)) return;
  // The shared BOHtools font files (/shared/fonts/…/*.woff2) never change: the saved copy if there is one
  if (sameOrigin && url.pathname.startsWith('/shared/fonts/') && url.pathname.endsWith('.woff2')) {
    e.respondWith(caches.open(CACHE).then(async (cache) => (await cache.match(req)) || fetch(req).then((res) => {
      if (res.ok) cache.put(req, res.clone());
      return res;
    })));
    return;
  }
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const fromCache = () => cache.match(req, { ignoreSearch: sameOrigin });
    try {
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), sameOrigin ? 3500 : 6000);
      const res = await fetch(req, { signal: ctl.signal, cache: sameOrigin ? 'no-cache' : 'default' });
      clearTimeout(t);
      if (res.ok && (res.type === 'basic' || res.type === 'cors')) cache.put(req, res.clone());
      return res;
    } catch (err) {
      return (await fromCache()) || Response.error();
    }
  })());
});
