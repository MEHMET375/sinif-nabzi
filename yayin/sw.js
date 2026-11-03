// Ana ekrana eklenebilmesi için basit servis çalışanı.
// Önce internetten en güncel dosyayı almaya çalışır; internet yoksa kayıtlı kopyayı gösterir.
// Firebase istekleri (başka alan adları) hiç önbelleğe alınmaz.
const ONBELLEK = 'sinif-nabzi-v2';
const DOSYALAR = ['./', 'index.html', 'style.css', 'firebase-config.js', 'js/ogrenci.js', 'manifest.webmanifest', 'ikon/ikon-192.png', 'katex/katex.min.css'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(ONBELLEK).then((c) => c.addAll(DOSYALAR)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== ONBELLEK).map((k) => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((yanit) => {
        const kopya = yanit.clone();
        caches.open(ONBELLEK).then((c) => c.put(e.request, kopya)).catch(() => {});
        return yanit;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true })),
  );
});
