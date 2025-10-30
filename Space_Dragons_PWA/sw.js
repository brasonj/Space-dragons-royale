self.addEventListener('install', function(e) {
  e.waitUntil(
    caches.open('space-dragons-v1').then(function(cache) {
      return cache.addAll([
        '/',
        'index.html',
        'style.css',
        'game_v3.js',
        'icon-192.png',
        'icon-512.png'
      ]);
    })
  );
});

self.addEventListener('fetch', function(event) {
  event.respondWith(
    caches.match(event.request).then(function(response) {
      return response || fetch(event.request);
    })
  );
});
