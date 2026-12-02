const C = 'siam-v10', ASSETS = ['./', './index.html', './css/style.css', './js/config.js', './js/app.js', './manifest.json', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(ASSETS))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.hostname.includes('script.google.com') || u.hostname.includes('googleusercontent.com')) return; // API selalu ke jaringan
  // aset statis: tampil instan dari cache, perbarui di latar belakang
  e.respondWith(caches.match(e.request).then(c => { const n = fetch(e.request).then(r => { if (r.ok) caches.open(C).then(x => x.put(e.request, r.clone())); return r; }).catch(() => c); return c || n; }));
});
