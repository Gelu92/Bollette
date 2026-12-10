const VERSIONE = 'bollette-v28';
const FILE = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './icon-maskable-192.png', './icon-maskable-512.png',
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSIONE).then(c => Promise.all(FILE.map(f => c.add(f).catch(() => {})))));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== VERSIONE && n !== 'condivisi').map(n => caches.delete(n)))));
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);

  // PDF condivisi da altre app (Android: Condividi → Bollette)
  if (e.request.method === 'POST' && url.pathname.endsWith('/condividi')) {
    e.respondWith((async () => {
      const dati = await e.request.formData();
      const c = await caches.open('condivisi');
      let i = 0;
      for (const f of dati.getAll('pdf')) {
        if (typeof f === 'string') continue;
        await c.put(new Request('./condiviso-' + Date.now() + '-' + (i++)),
          new Response(f, {headers: {'content-type': 'application/pdf', 'x-nome': encodeURIComponent(f.name || 'documento.pdf')}}));
      }
      return Response.redirect(new URL('./?condiviso=1', self.registration.scope).href, 303);
    })());
    return;
  }
  if (e.request.method !== 'GET') return;

  // App: prima la rete (così prendi gli aggiornamenti), se offline la copia salvata
  if (url.origin === location.origin) {
    e.respondWith(fetch(e.request).then(r => {
      const copia = r.clone(); caches.open(VERSIONE).then(c => c.put(e.request, copia)); return r;
    }).catch(() => caches.match(e.request, {ignoreSearch: true}).then(r => r || caches.match('./index.html'))));
    return;
  }
  // Librerie esterne: prima la copia salvata
  if (url.hostname === 'cdnjs.cloudflare.com') {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => {
      const copia = res.clone(); caches.open(VERSIONE).then(c => c.put(e.request, copia)); return res;
    })));
  }
});
