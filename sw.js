// Coralcrafter – Service Worker
// Todo o app é local (sem CDN), então funciona 100% offline depois da primeira visita.
// Mude a versão abaixo para forçar a atualização do cache.
const CACHE_NAME = 'coralcrafter-v6';
const AUDIO_CACHE = 'coralcrafter-audios-v1'; // amostras preservadas entre atualizações

const PRECACHE_URLS = [
  './',
  './index.html',
  './style.css',
  './audio.js',
  './io.js',
  './demos.js',
  './app.js',
  './manifest.json',
  './icon-72x72.png',
  './icon-96x96.png',
  './icon-128x128.png',
  './icon-144x144.png',
  './icon-152x152.png',
  './icon-192x192.png',
  './icon-384x384.png',
  './icon-512x512.png',
  './icon-maskable-192x192.png',
  './icon-maskable-512x512.png',
  './apple-touch-icon.png',
  './favicon-32x32.png'
];

// ── Install: pré-cache dos arquivos locais ───────────────────────────────────
self.addEventListener('install', (event) => {
  event.waitUntil(
    Promise.all([
      caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)),
      // amostras (3 MB): só baixa se ainda não estiverem guardadas
      caches.open(AUDIO_CACHE).then(async (cache) => {
        if (await cache.match('./coral-voices.bin')) return;
        const old = await caches.match('./coral-voices.bin'); // aproveita o cache antigo
        if (old) await cache.put('./coral-voices.bin', old);
        else await cache.add('./coral-voices.bin');
      }).catch(() => {}),
    ]).then(() => self.skipWaiting())
  );
});

// ── Activate: remove caches antigos ─────────────────────────────────────────
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(names.filter((n) => n !== CACHE_NAME && n !== AUDIO_CACHE).map((n) => caches.delete(n)))
    ).then(() => self.clients.claim())
  );
});

// ── Fetch: rede primeiro para navegação e arquivos do app (sempre a versão
//    mais nova quando online), cache como reserva offline ─────────────────────
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Amostras de coro: cache primeiro (já estão no aparelho; não baixar de novo)
  if (url.pathname.endsWith('/coral-voices.bin')) {
    event.respondWith(caches.open(AUDIO_CACHE).then(async (cache) => {
      const cached = await cache.match(request, { ignoreSearch: true });
      if (cached) return cached;
      const res = await fetch(request);
      if (res && res.ok) cache.put(request, res.clone());
      return res;
    }));
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }
        return response;
      })
      .catch(() =>
        caches.match(request, { ignoreSearch: true }).then((cached) =>
          cached || (request.mode === 'navigate' ? caches.match('./index.html') : undefined)
        )
      )
  );
});
