const CACHE_NAME = 'subzero-v6';

// При установке кэшируем только иконку/манифест (статика без хэшей)
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll(['/subzero/manifest.json', '/subzero/icon-192.png', '/subzero/icon-512.png'])
        .catch(() => {})
    )
  );
  self.skipWaiting();
});

// При активации удаляем ВСЕ старые кэши (важно для будущих деплоев)
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // API и внешние ресурсы — не трогаем кэш вообще (всегда сеть)
  if (
    url.hostname.includes('render.com') ||
    url.hostname.includes('supabase') ||
    url.hostname.includes('railway') ||
    url.hostname.includes('google.com')
  ) {
    return;
  }

  // Навигация и HTML — NETWORK-FIRST (всегда свежий index.html → свежий бандл)
  if (
    event.request.mode === 'navigate' ||
    url.pathname.endsWith('/') ||
    url.pathname.endsWith('.html')
  ) {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(event.request, copy));
          return res;
        })
        .catch(() =>
          caches.match(event.request).then((r) => r || caches.match('/subzero/index.html'))
        )
    );
    return;
  }

  // JS/CSS/картинки (с хэшами в имени) — CACHE-FIRST (новый деплой = новый хэш = сам обновится)
  event.respondWith(
    caches.match(event.request).then((cached) =>
      cached ||
      fetch(event.request).then((res) => {
        const copy = res.clone();
        caches.open(CACHE_NAME).then((c) => c.put(event.request, copy));
        return res;
      })
    )
  );
});