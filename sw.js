import { ASSETS, VERSION } from './offline-manifest.js';
import { isApplicationRequest } from './js/services/offline-policy.js';

const prefix = `rotina-rh-app-${new URL(self.registration.scope).pathname}-`;
const cacheName = prefix + VERSION;

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      await cache.addAll(ASSETS.map((file) => new URL(file, self.registration.scope).href));
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  if (!isApplicationRequest(event.request, self.registration.scope, ASSETS)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(cacheName);
      const url = new URL(event.request.url);
      const key = url.pathname.endsWith('/')
        ? new URL('index.html', self.registration.scope).href
        : event.request;
      try {
        const response = await fetch(event.request);
        if (response.ok) await cache.put(key, response.clone());
        return response;
      } catch {
        const cached = await cache.match(key);
        if (cached) return cached;
        return new Response('Reabra o Rotina RH depois de preparar o uso offline.', {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        });
      }
    })()
  );
});
