const CACHE_NAME = 'thapar-pulse-v89';

const APP_SHELL = [
  './',
  './index.html',
  './privacy.html',
  './terms.html',
  './manifest.webmanifest',
  './data/timetable.json',
  './favicon.ico',
  './css/index.css',
  './css/components.css',
  './js/pool_resources.js',
  './js/data.js',
  './js/attendance.js',
  './js/rideshare.js',
  './js/mess.js',
  './js/academic.js',
  './js/marketplace.js',
  './js/societies.js',
  './js/feed.js',
  './js/timetable.js',
  './js/campus-map.js',
  './js/app.js',
  './assets/favicon-48.png',
  './assets/favicon-96.png',
  './assets/favicon-192.png',
  './assets/tp-mark-512.png',
  './assets/icon-maskable-192.png',
  './assets/icon-maskable-512.png',
  './assets/auth-login.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.allSettled(
        APP_SHELL.map((url) =>
          fetch(url, { cache: 'no-cache' }).then((res) => {
            if (res && res.ok) return cache.put(url, res);
            return undefined;
          })
        )
      ))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Network-first (no HTTP cache on shell updates) so deployments stay fresh, falling back to cache offline
  const isShellAsset = request.mode === 'navigate' || url.pathname === '/' || /\.(html|css|js|webmanifest)$/i.test(url.pathname);
  event.respondWith(
    (isShellAsset ? fetch(request, { cache: 'no-cache' }) : fetch(request))
      .then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request, { ignoreSearch: true }).then((cached) => {
        if (cached) return cached;
        if (request.mode === 'navigate') return caches.match('./').then((r) => r || caches.match('./index.html'));
        return Response.error();
      }))
  );
});
