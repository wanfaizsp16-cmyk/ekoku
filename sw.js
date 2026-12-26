const CACHE_NAME = 'koku-pro-pwa-v3';
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './css.css',
  './firebase-api.js',
  './script.js',
  './script2.js',
  './script3.js',
  './script4.js',
  './script5.js',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

// Pasang Service Worker & simpan aset teras ke dalam cache
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE);
    }).catch((err) => {
      console.warn('Sebahagian fail gagal disimpan ke cache:', err);
    })
  );
  self.skipWaiting();
});

// Bersihkan cache lama apabila versi baharu diaktifkan
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    })
  );
  self.clients.claim();
});

// Strategi Network-First untuk API Firestore, Cache-First untuk fail statik
self.addEventListener('fetch', (event) => {
  const reqUrl = event.request.url;

  // Jangan cache permintaan ke Firebase Firestore / Google APIs
  if (reqUrl.includes('firestore.googleapis.com') || event.request.method !== 'GET') {
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cachedRes) => {
      if (cachedRes) return cachedRes;
      return fetch(event.request).then((networkRes) => {
        return networkRes;
      });
    })
  );
});
