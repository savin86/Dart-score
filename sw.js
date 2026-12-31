// Change VERSION with each release, together with app.js.
const VERSION = '0.13.0';
const PREFIX = 'dart-score-';
const CACHE = PREFIX + VERSION;
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'store.js', 'game.js', 'rules.js', 'clock.js', 'cricket.js', 'killer.js', 'finish.js', 'device.js', 'confirm.js', 'voice.js', 'voice-index.js', 'voice.bin', 'match.js', 'history.js', 'history-view.js', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(n => n.startsWith(PREFIX) && n !== CACHE).map(n => caches.delete(n)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => { if (event.data === 'update') self.skipWaiting(); });

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  event.respondWith(caches.open(CACHE).then(async cache =>
    (await cache.match(event.request, { ignoreSearch: true })) ?? fetch(event.request)));
});
