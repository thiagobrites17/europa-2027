// Service worker: deixa o app e os mapas funcionando sem internet.
const V = 'eu27-v10';
const SHELL = ['./', './index.html', './app.js', './config.js', './style.css', './cover.js', './cover-geo.js', './planilha.js', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
const CDN = /^https:\/\/(unpkg\.com|cdnjs\.cloudflare\.com|www\.gstatic\.com\/firebasejs|fonts\.(googleapis|gstatic)\.com)\//;
const TILES = /^https:\/\/tiles\.openfreemap\.org\//;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('eu27-v') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const u = e.request.url;
  if (e.request.method !== 'GET') return;
  // Mapas e bibliotecas: usa o que está guardado; busca na rede só se faltar.
  if (TILES.test(u) || CDN.test(u)) {
    e.respondWith(caches.open(TILES.test(u) ? 'eu27-tiles' : 'eu27-cdn').then(async c => {
      const hit = await c.match(e.request);
      if (hit) return hit;
      const r = await fetch(e.request);
      if (r.ok) c.put(e.request, r.clone());
      return r;
    }));
    return;
  }
  // Arquivos do próprio app: rede primeiro (pega atualizações), cópia guardada se offline.
  if (new URL(u).origin === location.origin) {
    // no-cache: sempre confere com o servidor se há versão nova (evita o cache de 10 min do GitHub Pages)
    e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).then(r => {
      if (r.ok) caches.open(V).then(c => c.put(e.request, r.clone()));
      return r;
    }).catch(() => caches.match(e.request).then(h => h || caches.match('./index.html'))));
  }
});

// Pedido do app: baixar lista de tiles para uso offline.
self.addEventListener('message', async e => {
  if (e.data?.type !== 'prefetch') return;
  const c = await caches.open('eu27-tiles');
  let done = 0, fail = 0;
  const urls = e.data.urls;
  const port = e.ports[0];
  for (let i = 0; i < urls.length; i += 8) {
    await Promise.all(urls.slice(i, i + 8).map(async url => {
      try {
        if (!(await c.match(url))) { const r = await fetch(url); if (r.ok) await c.put(url, r); else fail++; }
      } catch { fail++; }
      done++;
    }));
    port?.postMessage({ done, total: urls.length, fail });
  }
  port?.postMessage({ done, total: urls.length, fail, end: true });
});
