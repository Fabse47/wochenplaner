// Offline-Betrieb: online immer die neueste Version, ohne Netz die zuletzt geladene.
const CACHE = 'wochenplaner-v9';
const FILES = ['./', 'config.js', 'manifest.webmanifest', 'css/app.css', 'vendor/supabase.js', 'fonts/young-serif.woff2', 'fonts/figtree.woff2',
  'icons/icon-192.png', 'icons/apple-touch-icon.png',
  ...['app', 'util', 'planner', 'when', 'store', 'sync', 'apple', 'ui', 'icons', 'tasks', 'events', 'garmin', 'sky', 'morph', 'merge', 'people', 'google', 'photos', 'gym', 'chart', 'form', 'acts', 'trends', 'pot'].map((f) => `js/${f}.js`),
  ...['home', 'woche', 'kalender', 'vision', 'ordner', 'routinen', 'finanzen', 'health', 'gym', 'koerper', 'tagebuch', 'einstellungen'].map((f) => `js/views/${f}.js`)];
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('wochenplaner-') && n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const { request: r } = e, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), key = r.mode === 'navigate' ? './' : r;
    const net = fetch(r.mode === 'navigate' ? r : new Request(r, { cache: 'no-cache' })).then((res) => { if (res.ok) c.put(key, res.clone()); return res; });
    const old = await c.match(key);
    if (!old) return net;
    // Bei wackligem Netz nicht ewig warten
    return Promise.race([net.catch(() => old), new Promise((ok) => setTimeout(() => ok(old), 2500))]);
  })());
});
