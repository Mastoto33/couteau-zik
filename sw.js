/* COUTEAU ZIK — service worker : le site marche sans réseau (outils, théorie, morceaux, fiches déjà vues) */
const V = 'cz-v1';
const CORE = ['./', 'index.html', 'config.js', 'site.webmanifest', 'favicon.svg', 'favicon-32.png', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'icon-maskable-512.png'];
const MAX_IMG = 150;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('cz-') && k !== V && k !== 'cz-img').map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function trim(c) {
  const ks = await c.keys();
  if (ks.length > MAX_IMG) for (const k of ks.slice(0, ks.length - MAX_IMG)) await c.delete(k);
}

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  // Données vivantes : jamais en cache (compte, lecteur, recherches en ligne, fonds de carte des sorties)
  if (u.hostname.endsWith('supabase.co') || u.hostname === 'api.deezer.com' || u.hostname.endsWith('wikipedia.org') ||
      (u.hostname === 'www.theaudiodb.com' && u.pathname.includes('/api/')) || u.hostname === 'widget.deezer.com' ||
      u.hostname.endsWith('openstreetmap.org')) return;

  // Le site lui-même : réseau d'abord (pour recevoir les mises à jour), cache si hors ligne
  if (u.origin === self.location.origin) {
    e.respondWith(fetch(r).then(res => {
      if (res.ok) { const cl = res.clone(); caches.open(V).then(c => c.put(r, cl)); }
      return res;
    }).catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || caches.match('index.html'))));
    return;
  }

  // Polices et bibliothèque de connexion : cache, mis à jour en arrière-plan
  if (/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname) || u.hostname === 'cdn.jsdelivr.net') {
    e.respondWith(caches.open(V).then(c => c.match(r).then(m => {
      const f = fetch(r).then(res => { if (res.ok || res.type === 'opaque') c.put(r, res.clone()); return res; }).catch(() => m);
      return m || f;
    })));
    return;
  }

  // Images (photos, logos, drapeaux, pochettes) : cache d'abord, 150 images max
  if (r.destination === 'image') {
    e.respondWith(caches.open('cz-img').then(c => c.match(r).then(m => m || fetch(r).then(res => {
      if (res.ok || res.type === 'opaque') { c.put(r, res.clone()); trim(c); }
      return res;
    }).catch(() => m))));
  }
});
