const CACHE_NAME = 'bitj-schools-v18';
const APP_SHELL = [
  '/',
  '/index.html',
  '/styles.css',
  '/script.js',
  '/manifest.webmanifest',
  '/admin.webmanifest',
  '/assets/bitj-logo.svg',
  '/assets/bitj-official-logo.png',
  '/assets/bitj-app-icon-192.png?v=4',
  '/admissions.html',
  '/academics.html',
  '/school-life.html',
  '/news-events.html',
  '/contact.html',
  '/faq.html',
  '/family-guide.html',
  '/portal.html',
  '/portal-admin.html',
  '/teacher-portal.html',
  '/payment.html','/speak-up.html','/safeguarding-admin.html',
  '/owner-login.html',
  '/firebase-config.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll(APP_SHELL).catch(() => Promise.all(
        APP_SHELL.map((url) => cache.add(url).catch(() => undefined))
      ))
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).then((response) => {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        return response;
      }).catch(async () => {
        const adminRoute = url.pathname === '/owner-login.html' || url.pathname === '/portal-admin.html' || url.pathname === '/safeguarding-admin.html';
        const teacherRoute = url.pathname === '/teacher-portal.html';
        return (await caches.match(request)) || (await caches.match(teacherRoute ? '/teacher-portal.html' : (adminRoute ? '/owner-login.html' : '/index.html')));
      })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => cached || fetch(request).then((response) => {
      if (response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
      }
      return response;
    }))
  );
});
